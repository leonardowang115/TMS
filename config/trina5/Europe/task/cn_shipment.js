function logmsg(msg) {
  common.getLogger("**********cn_shipment.js**********").info(msg);
}

/**
 * 定时判定总部运单的国际运输段对应的海外业务类型，用于自动生成海外当地订单，目前仅有欧洲业务可使用
 * 2025/01/15 gaoyang
 */
tasks.tagBsToInboundOrDirectTasks = function($, taskContext, args){
    //1、分别获取未判断类型的五期运单、四期运单-id/提单号/运单号/销售区域/区域细分/客户名称/目的港名称/销售类型
    var shipment4Sql = "select id,bl_no,shipment_no,sales_area,area_sub_no,customer_name,port_of_dest_location_name,channel,dest_location_name from tri_tm_shipment where is_old_system = '1' and oversea_order_type is null and shipment_type in ('3','5','6','7') and insert_date > sysdate - 210 and rownum <= 1000 order by insert_date desc";//四期运单仅有海运段分类
    var shipment5Sql = "select id,bl_no,shipment_no,sales_area,area_sub_no,customer_name,port_of_dest_location_name,channel,dest_location_name from tri_tm_shipment where is_old_system = '0' and oversea_order_type is null and shipment_type in ('3','5','6','7') and insert_date > sysdate - 210 and rownum <= 1000 order by insert_date desc";//五期运单按运输方式进行区分：海运、铁运、空运、陆运
    logmsg("================shipment4Sql===============" + shipment4Sql);
    logmsg("================shipment5Sql===============" + shipment5Sql);
    var shiment4Data = $.queryService.jdbcTemplate.queryForList(shipment4Sql);
    var shiment5Data = $.queryService.jdbcTemplate.queryForList(shipment5Sql);
    logmsg("================shiment4Data.length===============" + shiment4Data.length);
    logmsg("================shiment5Data.length===============" + shiment5Data.length);
    var bsBlNoByEuDirect = common.arrayList();  //欧洲港口直发
    var bsBlNoByEuRmaInbound = common.arrayList();  //欧洲RMA备货
    var bsBlNoByEuInbound_HIH = common.arrayList(); //欧洲非RMA备货-HIH
    var bsBlNoByEuInbound_ES = common.arrayList(); //欧洲非RMA备货-ES
    var bsBlNoByEuInbound_VMR = common.arrayList(); //欧洲非RMA备货-VMR
    var bsBlNoByEuInbound_NULL = common.arrayList(); //欧洲非RMA备货-NULL
    var bsBlNoByOverseaDirect = common.arrayList(); //其他区域港口直发
    var bsBlNoByOverseaRmaInbound = common.arrayList(); //其他区域RMA备货
    var bsBlNoByOverseaInbound = common.arrayList();  //其他区域非RMA备货
    var bsBlNoByOverseaOtherType = common.arrayList();  //未知类型
    var blNoMapSet = common.hashMap();
    //2、五期运单判断分类
    for (var i = 0; i < shiment5Data.length; i++) {
      var id = shiment5Data[i].id;
      var bl_no = shiment5Data[i].bl_no;
      var shipment_no = shiment5Data[i].shipment_no;
      var customer_name = shiment5Data[i].customer_name;  //客户名称
      var sales_area = shiment5Data[i].sales_area;  //销售区域
      var area_sub_no = shiment5Data[i].area_sub_no;  //区域细分
      var port_of_dest_location_name = common.isNullOrEmpty(shiment5Data[i].port_of_dest_location_name) ? shiment5Data[i].dest_location_name : shiment5Data[i].port_of_dest_location_name;  //目的港名称
      port_of_dest_location_name = !common.isNullOrEmpty(port_of_dest_location_name) ? port_of_dest_location_name.toString().replace("TRINA.","") : port_of_dest_location_name
      var channel = shiment5Data[i].channel;  //销售类型

      //按提单处理，已处理的跳过
      if (common.isNullOrEmpty(bl_no)) {
        continue;
      }else {
        if (!blNoMapSet[bl_no]) {
          blNoMapSet.put(bl_no,"1");
        }else {
          continue;
        }
      }

      if (common.isNullOrEmpty(customer_name)) {
        //客户名称为空，未知类型
        bsBlNoByOverseaOtherType.add(bl_no);
      }else if (customer_name.toString().toUpperCase().indexOf("RMA备货") >= 0 && customer_name.toString().toUpperCase().indexOf("虚拟库") < 0) {
        //客户名称包含[RMA备货]、不包含[虚拟库]，则为RMA备货，继续判断是否为欧洲业务
        if (!common.isNullOrEmpty(area_sub_no) && area_sub_no.toString().toUpperCase().indexOf("EU") >= 0) {
          bsBlNoByEuRmaInbound.add(bl_no);
        }else {
          bsBlNoByOverseaRmaInbound.add(bl_no);
        }
      }else if (customer_name.toString().toUpperCase().indexOf("备货") >= 0 && customer_name.toString().toUpperCase().indexOf("RMA备货") < 0 && customer_name.toString().toUpperCase().indexOf("虚拟库") < 0) {
        //客户名称包含[备货]、不包含[RMA备货]、不包含[虚拟库]，则为非RMA备货，继续判断是否为欧洲业务
        if (!common.isNullOrEmpty(channel) && (channel.toString().toUpperCase() == 'UTILITY' || channel.toString().toUpperCase() == 'DISTRIBUTION')) {
          if (!common.isNullOrEmpty(sales_area) && sales_area.toString().indexOf("EU") >= 0) {
            //欧洲非RMA备货
            if (!common.isNullOrEmpty(channel) && channel.toString().toUpperCase() == 'UTILITY') {
              // a)、判断渠道是否为【Utility】，是则渠道字段赋值【Utility】、承运商为EasySent、业务类型为备货、订单类型为组件；
              bsBlNoByEuInbound_ES.add(bl_no);//欧洲非RMA备货-ES
            }else if (!common.isNullOrEmpty(channel) && channel.toString().toUpperCase() == 'DISTRIBUTION') {
              // b)、渠道为【Distribution】，判断港口：ROTTERDAM-海航、ANTWERP-VMR、KOPER-海航；渠道字段赋值【Distribution】、业务类型为备货、订单类型为组件；
              // c)、其他卸货港暂时赋值情况为：渠道字段赋值【Distribution】、业务类型为备货、订单类型为组件、承运商字段为空；
              if (!common.isNullOrEmpty(port_of_dest_location_name) && (port_of_dest_location_name.toString().toUpperCase() == 'ROTTERDAM' || port_of_dest_location_name.toString().toUpperCase() == 'KOPER')) {
                //非RMA备货-承运商-海航
                bsBlNoByEuInbound_HIH.add(bl_no);//欧洲非RMA备货-HIH
              }else if (!common.isNullOrEmpty(port_of_dest_location_name) && (port_of_dest_location_name.toString().toUpperCase() == 'ANTWERP' || port_of_dest_location_name.toString().toUpperCase() == 'ANTWERPEN')) {
                //非RMA备货-承运商-VMR
                bsBlNoByEuInbound_VMR.add(bl_no);//欧洲非RMA备货-VMR
              }else {
                //非RMA备货-承运商-未知
                bsBlNoByEuInbound_NULL.add(bl_no); //欧洲非RMA备货-NULL
              }
            }else {
              //未知类型
              bsBlNoByOverseaOtherType.add(bl_no);
            }
          }else {
            //其他区域非RMA备货
            bsBlNoByOverseaInbound.add(bl_no);
          }
        }else {
          //未知类型
          bsBlNoByOverseaOtherType.add(bl_no);
        }
      }else if (customer_name.toString().toUpperCase().indexOf("虚拟库备货") >= 0) {
        //客户名称包含[虚拟库备货]，则为港口直发业务，继续判断是否为欧洲业务
        if (!common.isNullOrEmpty(sales_area) && sales_area.toString().indexOf("EU") >= 0 && channel.toString().toUpperCase() == 'UTILITY') {
          bsBlNoByEuDirect.add(bl_no);
        }else {
          bsBlNoByOverseaDirect.add(bl_no);
        }
      }else {
        //其他情况视为未知类型
        bsBlNoByOverseaOtherType.add(bl_no);
      }
    }
    //3、四期运单判断分类
    for (var i = 0; i < shiment4Data.length; i++) {
      var id = shiment4Data[i].id;
      var bl_no = shiment4Data[i].bl_no;
      var shipment_no = shiment4Data[i].shipment_no;
      var customer_name = shiment4Data[i].customer_name;  //客户名称
      var sales_area = shiment4Data[i].sales_area;  //销售区域
      var area_sub_no = shiment4Data[i].area_sub_no;  //区域细分
      // var port_of_dest_location_name = shiment4Data[i].port_of_dest_location_name;  //目的港名称
      var port_of_dest_location_name = common.isNullOrEmpty(shiment4Data[i].port_of_dest_location_name) ? shiment4Data[i].dest_location_name : shiment4Data[i].port_of_dest_location_name;  //目的港名称
      port_of_dest_location_name = !common.isNullOrEmpty(port_of_dest_location_name) ? port_of_dest_location_name.toString().replace("TRINA.","") : port_of_dest_location_name
      var channel = shiment4Data[i].channel;  //销售类型

      //按提单处理，已处理的跳过
      if (common.isNullOrEmpty(bl_no)) {
        continue;
      }else {
        if (!blNoMapSet[bl_no]) {
          blNoMapSet.put(bl_no,"1");
        }else {
          continue;
        }
      }

      if (common.isNullOrEmpty(customer_name)) {
        //客户名称为空，未知类型
        bsBlNoByOverseaOtherType.add(bl_no);
      }else if (customer_name.toString().toUpperCase().indexOf("RMA备货") >= 0 && customer_name.toString().toUpperCase().indexOf("虚拟库") < 0) {
        //客户名称包含[RMA备货]、不包含[虚拟库]，则为RMA备货，继续判断是否为欧洲业务
        //RMA备货业务，判断目的港是否为鹿特丹，是则欧洲RMA备货业务
        if (!common.isNullOrEmpty(channel) && (channel.toString().toUpperCase() == 'UTILITY' || channel.toString().toUpperCase() == 'DISTRIBUTION')) {
          if (!common.isNullOrEmpty(port_of_dest_location_name) && port_of_dest_location_name.toString().toUpperCase() == 'ROTTERDAM') {
            //欧洲RMA备货
            bsBlNoByEuRmaInbound.add(bl_no);
          }else {
            //非欧洲RMA备货
            bsBlNoByOverseaRmaInbound.add(bl_no);
          }
        }else {
          //未知类型
          bsBlNoByOverseaOtherType.add(bl_no);
        }
      }else if (customer_name.toString().toUpperCase().indexOf("备货") >= 0 && customer_name.toString().toUpperCase().indexOf("RMA备货") < 0 && customer_name.toString().toUpperCase().indexOf("虚拟库") < 0) {
        //客户名称包含[备货]、不包含[RMA备货]、不包含[虚拟库]，则为非RMA备货，继续判断是否为欧洲业务
        //非RMA备货业务，判断销售类型、目的港，判定是否为欧洲业务，并指定供应商：
        if (!common.isNullOrEmpty(channel) && (channel.toString().toUpperCase() == 'UTILITY' || channel.toString().toUpperCase() == 'DISTRIBUTION')) {
          if (!common.isNullOrEmpty(sales_area) && sales_area.toString().indexOf("EU") >= 0) {
            //欧洲非RMA备货
            if (!common.isNullOrEmpty(channel) && channel.toString().toUpperCase() == 'UTILITY') {
              // a)、判断渠道是否为【Utility】，是则渠道字段赋值【Utility】、承运商为EasySent、业务类型为备货、订单类型为组件；
              bsBlNoByEuInbound_ES.add(bl_no);//欧洲非RMA备货-ES
            }else if (!common.isNullOrEmpty(channel) && channel.toString().toUpperCase() == 'DISTRIBUTION') {
              // b)、渠道为【Distribution】，判断港口：ROTTERDAM-海航、ANTWERP-VMR、KOPER-海航；渠道字段赋值【Distribution】、业务类型为备货、订单类型为组件；
              // c)、其他卸货港暂时赋值情况为：渠道字段赋值【Distribution】、业务类型为备货、订单类型为组件、承运商字段为空；
              if (!common.isNullOrEmpty(port_of_dest_location_name) && (port_of_dest_location_name.toString().toUpperCase() == 'ROTTERDAM' || port_of_dest_location_name.toString().toUpperCase() == 'KOPER')) {
                //非RMA备货-承运商-海航
                bsBlNoByEuInbound_HIH.add(bl_no);//欧洲非RMA备货-HIH
              }else if (!common.isNullOrEmpty(port_of_dest_location_name) && (port_of_dest_location_name.toString().toUpperCase() == 'ANTWERPEN' || port_of_dest_location_name.toString().toUpperCase() == 'ANTWERP')) {
                //非RMA备货-承运商-VMR
                bsBlNoByEuInbound_VMR.add(bl_no);//欧洲非RMA备货-VMR
              }else {
                //非RMA备货-承运商-未知
                bsBlNoByEuInbound_NULL.add(bl_no); //欧洲非RMA备货-NULL
              }
            }else {
              //未知类型
              bsBlNoByOverseaOtherType.add(bl_no);
            }
          }else {
            //其他区域非RMA备货
            bsBlNoByOverseaInbound.add(bl_no);
          }
        }else {
          //未知类型
          bsBlNoByOverseaOtherType.add(bl_no);
        }
      }else if (customer_name.toString().toUpperCase().indexOf("虚拟库备货") >= 0) {
        //客户名称包含[虚拟库备货]，则为港口直发业务，继续判断是否为欧洲业务
        if (!common.isNullOrEmpty(sales_area) && sales_area.toString().indexOf("EU") >= 0 && channel.toString().toUpperCase() == 'UTILITY') {
          bsBlNoByEuDirect.add(bl_no);
        }else {
          bsBlNoByOverseaDirect.add(bl_no);
        }
      }else {
        //其他情况视为未知类型
        bsBlNoByOverseaOtherType.add(bl_no);
      }
    }
    //4、按类型更新运单判断类型字段数据-更新海外订单类型、是否有规则指定的承运商、是否需要生成欧洲订单
    if (bsBlNoByEuDirect.length > 0) {
      //4.1、欧洲港口直发-有数据
      $.queryService.createUpdate("tm_shipment").in("bl_no",bsBlNoByEuDirect).set("oversea_order_type","euDirect").set("eu_stock_type", "BNULL").set("eu_order_stock", "Y").update();
    }
    if (bsBlNoByEuRmaInbound.length > 0) {
      //4.2、欧洲RMA备货-有数据
      $.queryService.createUpdate("tm_shipment").in("bl_no",bsBlNoByEuRmaInbound).set("oversea_order_type","euRmaInbound").set("eu_stock_type", "RMA").set("eu_order_stock", "Y").update();
    }
    if (bsBlNoByEuInbound_HIH.length > 0) {
      //4.3、欧洲非RMA备货-HIH-有数据
      $.queryService.createUpdate("tm_shipment").in("bl_no",bsBlNoByEuInbound_HIH).set("oversea_order_type","euInbound").set("eu_stock_type", "BHIH").set("eu_order_stock", "Y").update();
    }
    if (bsBlNoByEuInbound_ES.length > 0) {
      //4.4、欧洲非RMA备货-ES-有数据
      $.queryService.createUpdate("tm_shipment").in("bl_no",bsBlNoByEuInbound_ES).set("oversea_order_type","euInbound").set("eu_stock_type", "BES").set("eu_order_stock", "Y").update();
    }
    if (bsBlNoByEuInbound_VMR.length > 0) {
      //4.5、欧洲非RMA备货-VMR-有数据
      $.queryService.createUpdate("tm_shipment").in("bl_no",bsBlNoByEuInbound_VMR).set("oversea_order_type","euInbound").set("eu_stock_type", "BVMR").set("eu_order_stock", "Y").update();
    }
    if (bsBlNoByEuInbound_NULL.length > 0) {
      //4.6、欧洲非RMA备货-NULL-有数据
      $.queryService.createUpdate("tm_shipment").in("bl_no",bsBlNoByEuInbound_NULL).set("oversea_order_type","euInbound").set("eu_stock_type", "BNULL").set("eu_order_stock", "Y").update();
    }
    if (bsBlNoByOverseaDirect.length > 0) {
      //4.7、其他区域港口直发-有数据
      $.queryService.createUpdate("tm_shipment").in("bl_no",bsBlNoByOverseaDirect).set("oversea_order_type","overseaDirect").set("eu_order_stock", "N").update();
    }
    if (bsBlNoByOverseaRmaInbound.length > 0) {
      //4.8、其他区域RMA备货-有数据
      $.queryService.createUpdate("tm_shipment").in("bl_no",bsBlNoByOverseaRmaInbound).set("oversea_order_type","overseaRmaInbound").set("eu_order_stock", "N").update();
    }
    if (bsBlNoByOverseaInbound.length > 0) {
      //4.9、其他区域非RMA备货-有数据
      $.queryService.createUpdate("tm_shipment").in("bl_no",bsBlNoByOverseaInbound).set("oversea_order_type","overseaInbound").set("eu_order_stock", "N").update();
    }
    if (bsBlNoByOverseaOtherType.length > 0) {
      //4.10、未知类型-有数据
      $.queryService.createUpdate("tm_shipment").in("bl_no",bsBlNoByOverseaOtherType).set("oversea_order_type","overseaOtherType").set("eu_order_stock", "N").update();
    }
}
tasks.tagBsToInboundOrDirectTasks.transaction = true;//加入事务控制

//四期运单生成欧洲备货订单
tasks.createEuInboundOrderTasks = function($, taskContext, args){
  var sql = "select sh.bl_no,eu_stock_type,line.gpi, ob.order_base_no, ob.image_group from tri_tm_shipment sh left join tri_tm_shipment_line line on line.shipment_id = sh.id left join tri_tm_order_base ob on ob.order_base_no = sh.order_base_no where rownum <= 2000 and ob.image_group is not null and sh.eu_order_process = 'NEW' and sh.eu_order_stock = 'Y' and oversea_order_type in ('euRmaInbound','euInbound') and shipment_type in ('3','5','6','7') and sh.BL_NO not in (select distinct t1.bl_no from tri_tm_shipment t1 where t1.oversea_order_type in ('euRmaInbound','euInbound') and t1.shipment_type in ('3','5','6','7') and not exists ( select 1 from tri_tm_shipment_line b1 where b1.shipment_no = t1.shipment_no)) GROUP by sh.bl_no,eu_stock_type,line.gpi, ob.order_base_no, ob.image_group";
  var blRows = $.jdbcTemplate.queryForList(sql); // 查询四期运单数据
  // common.getLogger("***EU日志***").info("海运段运单生成订单blRows:" + common.toJson(blRows));
  common.cn_shipment_gen_eu_order_stock($, blRows);
}
tasks.createEuInboundOrderTasks.transaction = true;//加入事务控制

//四期运单生成欧洲直发订单
tasks.createEuDirectOrderTasks = function($, taskContext, args){
  var sql = "select sh.bl_no,eu_stock_type,line.gpi, ob.order_base_no, ob.image_group from tri_tm_shipment sh left join tri_tm_shipment_line line on line.shipment_id = sh.id left join tri_tm_order_base ob on ob.order_base_no = sh.order_base_no where rownum <= 2000 and ob.image_group is not null and sh.eu_order_process = 'NEW' and sh.eu_order_stock = 'Y' and oversea_order_type = 'euDirect' and shipment_type in ('3','5','6','7') and sh.BL_NO not in (select distinct t1.bl_no from tri_tm_shipment t1 where t1.oversea_order_type = 'euDirect' and t1.shipment_type in ('3','5','6','7') and not exists ( select 1 from tri_tm_shipment_line b1 where b1.shipment_no = t1.shipment_no)) GROUP by sh.bl_no,eu_stock_type,line.gpi, ob.order_base_no, ob.image_group";
  var blRows = $.jdbcTemplate.queryForList(sql); // 查询四期运单数据
  common.cn_shipment_gen_eu_order_direct($, blRows);
}
tasks.createEuDirectOrderTasks.transaction = true;//加入事务控制

// 根据国内运单生成EU欧洲直发订单
common.cn_shipment_gen_eu_order_direct = function ($, blArray) {
    // 入库订单根据定时任务生成
    // 可先查找出所有未生成入库订单的运单，根据提单号合并，再根据提单号来进行生成入库订单操作，入参未提单号集合
    var shipmentTypeList = common.arrayList();
    shipmentTypeList.add('3');
    shipmentTypeList.add('5');
    shipmentTypeList.add('6');
    shipmentTypeList.add('7');

    var lane_type = "Inbound";
    var uniqueMap = common.hashMap();
      blArray.forEach(function (bl) {
        var gpiReal = common.isNullOrEmpty(bl.gpi) ? '' : common.get_customer_pi_real(bl.gpi);
        var uniqueStr = bl.bl_no + gpiReal;
        if (!uniqueMap[uniqueStr]) {
        uniqueMap.put(uniqueStr, 1);
        // 根据提单号查找运单号集合
        var selectBsSql = "select sh.bl_no, sh.id, sh.shipment_no, sh.m_etd, sh.m_atd, sh.bl_port_of_destination, sh.bl_eta, sh.m_eta, sh.m_ata, sh.inco_term, sh.customer_id, sh.customer_name, sh.log_work_group, sh.channel, sh.source_location_name, sh.source_location_id, sh.dest_location_name, sh.dest_location_id, sh.bl_no, sh.total_mw, sh.volume, sh.qty, sh.weight, line.in_order_no, (select count(1) box_count from tri_tm_shipment_line t3 where t3.shipment_no = SH.shipment_no) AS box_count, (select count(1) box_count2 from tri_tm_shipment_loadbox t3 where t3.shipment_no = SH.shipment_no) AS box_count2 from tri_tm_shipment sh left join tri_tm_shipment_line line on line.shipment_id = sh.id where sh.bl_no = '"+ bl.bl_no +"' and line.gpi like '"+ gpiReal +"%' and sh.eu_stock_type = '"+ bl.eu_stock_type +"' and sh.shipment_type in ('3','5','6','7') and line.in_order_no is null"
        logmsg("=========selectBsSql=========" + selectBsSql)
        var shipment_rows = $.queryService.jdbcTemplate.queryForList(selectBsSql)
        common.getLogger("***EU日志***").info("海运段运单生成订单bl:" + common.toJson(bl));
        // 根据提单号查找运单号集合
        // var shipment_rows = $.queryService.select("cn_shipment_query").eq("bl_no", bl.bl_no).eq("eu_stock_type", bl.eu_stock_type).in("shipment_type",shipmentTypeList).isNull("in_order_no").findAll(); // 查询数据
        if (shipment_rows.size() > 0) {// 理论上一定会有数据
          var shipment_no_array = common.arrayList();
          var is_out_line = true;
          for (var index = 0; index < shipment_rows.length; index++) {
            var row = shipment_rows[index];
            common.getLogger("***EU日志***").info("海运段运单生成订单shipmentRow:" + common.toJson(row));
            if (row.box_count > 0 && row.box_count2 > 0) {
              if (row.in_order_no) {
                // 已生成EU订单的运单不能再次生成
                throw common.messageTransportArgs($, "message.cn_shipment_gen_eu_order.exist_check", "选择的运单已生成EU订单{0}不能再次生成。", [row.in_order_no]);
              }
              shipment_no_array.add(row.shipment_no);
            }else {
              is_out_line = false;
              break;
            }
          }
          if (is_out_line) {//所有运单存在出库明细则需要新增订单
            common.getLogger("***EU日志***").info("海运段运单生成订单is_out_line:" + is_out_line);
            row = shipment_rows[0];
            // 订单主表数据
            var rowOrderNew = common.hashMap();
            rowOrderNew.data_source = "TMS";// 数据来源固定值
            rowOrderNew.data_source_no = row.bl_no;// 数据来源业务单号取提单号
            rowOrderNew.last_update_date = $.now();
            rowOrderNew.status = "New";
            rowOrderNew.agent_sys_status = "New";
            rowOrderNew.bu = "EUMU";//执行BU默认EUMU
            rowOrderNew.cn_shipment_id = row.id;
            rowOrderNew.cn_shipment_no = row.shipment_no;// 记录国内运单id和单号（随机取一个）
            rowOrderNew.source_port_etd = row.m_etd;// 中国港口预计离港时间//?
            rowOrderNew.etd = row.m_etd;// 中国港口预计离港时间
            rowOrderNew.source_port_atd = row.m_atd;// 中国港口实际离港时间//?
            rowOrderNew.atd = row.m_atd;// 中国港口实际离港时间
            rowOrderNew.bl_port_of_destination = row.bl_port_of_destination;// 提单目的港
            rowOrderNew.bl_eta = row.bl_eta;// 提单预计到港日期
            rowOrderNew.original_eta = row.m_eta;// 原始计划到达时间
            rowOrderNew.eta = row.m_eta;// 计划到达日期
            rowOrderNew.ata = row.m_ata;// 实际到达日期
            rowOrderNew.lane_type = "direct";// 运输段类型
            rowOrderNew.ori_lane_type = "direct";// 运输段类型
            rowOrderNew.inco_term = row.inco_term;
            rowOrderNew.customer_id = row.customer_id;
            rowOrderNew.customer_name = row.customer_name;
            // rowOrderNew.agent_id = row.carrier_id;
            // rowOrderNew.agent_name = row.carrier;// 货代
            rowOrderNew.work_group = row.log_work_group;
            rowOrderNew.channel = row.channel.trim().toUpperCase();
            rowOrderNew.order_type = "Module";
            rowOrderNew.business_type = "Sales";// 销售

            if (bl.eu_stock_type == "RMA") {
              rowOrderNew.channel = "RMA";
              rowOrderNew.agent_name = "HIH INTERNATIONAL LOGISTICS CO., LTD.";
            } else if (bl.eu_stock_type == "BES") {
              rowOrderNew.agent_name = "EASYSENT";
            } else if (bl.eu_stock_type == "BHIH") {
              rowOrderNew.agent_name = "HIH INTERNATIONAL LOGISTICS CO., LTD.";
            } else if (bl.eu_stock_type == "BVMR") {
              rowOrderNew.agent_name = "Van Moer";
            } else if (bl.eu_stock_type == "BNULL") {
              rowOrderNew.agent_name = null;
            }
            else {
              return;
            }
            var agent = common.get_agent_by_name($, rowOrderNew.agent_name);
            if (agent.sucess) {
              rowOrderNew.agent_id = agent.agent_id;
              rowOrderNew.agent_name = agent.agent_name;
            }else {
              rowOrderNew.agent_id = null;
              rowOrderNew.agent_name = null;
            }

            // 国内发货港
            var source_port = common.get_port_by_name($, row.source_location_name, row.source_location_id);
            if (source_port.sucess) {
              rowOrderNew.source_port_id = source_port.id;
              rowOrderNew.source_port_name = source_port.name;
              rowOrderNew.source_port_code = source_port.port_code;
            }else {
              rowOrderNew.source_port_id = row.source_location_id;
              rowOrderNew.source_port_name = row.source_location_name;
            }
            // 卸货港
            var discharge_port = common.get_port_by_name($, row.dest_location_name, row.dest_location_id);
            if (discharge_port.sucess) {
              rowOrderNew.discharge_port_id = discharge_port.id;
              rowOrderNew.discharge_port_name = discharge_port.name;
              rowOrderNew.discharge_port_code = discharge_port.code;
              rowOrderNew.source_location_id = discharge_port.id;
              rowOrderNew.source_location_name = discharge_port.name;
              rowOrderNew.sour_location_type = (discharge_port.type == 'port' ? 'Port' : discharge_port.type);
            }else {
              rowOrderNew.discharge_port_id = row.dest_location_id;
              rowOrderNew.discharge_port_name = row.dest_location_name;
              // rowOrderNew.source_location_id = row.dest_location_id;
              // rowOrderNew.source_location_name = discharge_port.name;
              // rowOrderNew.sour_location_type = ;
            }
            rowOrderNew.bl_no = row.bl_no;
            rowOrderNew.booking_no = row.booking_no;
            rowOrderNew.total_mw = row.total_mw;
            rowOrderNew.total_volume = row.volume;
            rowOrderNew.total_qty = row.qty;
            rowOrderNew.total_weight = row.weight;
            $.queryService.insert("in_order", rowOrderNew);
            // var lines = $.queryService.select("cn_shipment_loadbox_query").in("shipment_no", shipment_no_array).findAll(); // 查询数据
            var lines = $.queryService.select("cn_shipment_line_query").in("shipment_no", shipment_no_array).eq("sh__execute_bu", "CMBU").llike("gpi", gpiReal).findAll(); // 查询数据
            var shipmentLineIdList = common.arrayList();
            lines.forEach(function (line) {
              // 订单货物明细
              var rowLineNew = common.hashMap();
              rowLineNew.order_id = rowOrderNew.id;
              rowLineNew.order_no = rowOrderNew.order_no;
              rowLineNew.cn_shipment_landbox_id = line.id;
              shipmentLineIdList.add(line.id)
              rowLineNew.data_source = rowOrderNew.data_source;
              rowLineNew.last_update_date = $.now();
              rowLineNew.lot_no = line.lot_no;
              rowLineNew.so_no = line.out_so;//外部so
              rowLineNew.so_line_no = line.out_so_line_no;
              rowLineNew.product = line.product_code;
              // rowLineNew.product_category1 = row.category1;
              // rowLineNew.product_category2 = row.category2;
              // rowLineNew.product_category3 = row.category3;
              rowLineNew.power = line.power;
              rowLineNew.pallets = line.pallets;
              rowLineNew.weight = line.net_weight;
              rowLineNew.volumn = line.volume;
              rowLineNew.qty = line.qty;
              rowLineNew.watts = line.qty * line.power;
              rowLineNew.line_mw = rowLineNew.watts / 1000000;
              // rowLineNew.releases_batch = row.releasesBatch;
              // rowLineNew.qty_per_pallet = row.qty_per_pallet;
              rowLineNew.bl_no = row.bl_no;
              rowLineNew.inter_company_po = line.sh__pi_no;// PO号
              rowLineNew.booking_no = line.sh__booking_no //订舱号
              var m_vsl_voy = line.sh__m_vsl_voy.trim();
              if (m_vsl_voy) {
                var lo = m_vsl_voy.lastIndexOf("/");
                if (lo == -1) {
                  lo = m_vsl_voy.lastIndexOf(" ");
                  if (lo == -1) {
                    rowLineNew.ship_name = m_vsl_voy.trim();
                  } else {
                    rowLineNew.ship_name = m_vsl_voy.substring(0, lo).trim();
                    rowLineNew.voyage_number = m_vsl_voy.substring(lo + 1, m_vsl_voy.length).trim();
                  }
                } else {
                  rowLineNew.ship_name = m_vsl_voy.substring(0, lo).trim();
                  rowLineNew.voyage_number = m_vsl_voy.substring(lo + 1, m_vsl_voy.length).trim();
                }
              }
              rowLineNew.ship_line = line.sh__m_vsl_voy ? line.sh__shipowner.replace("TRINA.", "") : "";
              rowLineNew.container_type = line.sh__container_no;
              rowLineNew.container_no = line.sh__container_no;
              rowLineNew.seal_no = line.sh__seal_no;
              rowLineNew.cn_source_port_id = rowOrderNew.source_port_id
              rowLineNew.cn_source_port_name = rowOrderNew.source_port_name// 国内发货港
              rowLineNew.cn_source_port_code = rowOrderNew.source_port_code// 国内发货港

              rowLineNew.discharge_port_id = rowOrderNew.discharge_port_id
              rowLineNew.discharge_port_name = rowOrderNew.discharge_port_name// 卸货港
              rowLineNew.discharge_port_code = rowOrderNew.discharge_port_code// 卸货港
              rowLineNew.original_eta = line.sh__m_eta;// 原始预计到达日期
              rowLineNew.latest_eta = line.sh__m_eta;// 最新预计到达日期
              rowLineNew.source_port_etd = line.sh__m_etd;
              rowLineNew.source_port_atd = line.sh__m_atd;
              //pi号任取一个
              rowLineNew.customer_pi_no = line.gpi;
              rowLineNew.equipment = line.sh__equipment;
              rowOrderNew.inter_pi_no = row.pi_no;//line.gpi;
              rowOrderNew.customer_pi_no = row.pi_no;
              rowOrderNew.customer_pi_real = common.isNullOrEmpty(line.gpi) ? '' : common.get_customer_pi_real(line.gpi);
               // common.get_customer_pi_real(line.gpi)
              $.queryService.insert("in_order_line", rowLineNew);// 批量插入数据
            });
            $.queryService.update("in_order", rowOrderNew);// 更新整行数据
            var url = $.getStringPreference("Phase4Host", "http://172.22.2.118:8080") + "/handler/fileDownload?path=";
            var attrs = $.queryService.select("tm_lw_pod").eq("shipment_no", row.shipment_no).findAll(); // 查询数据
            attrs.forEach(function (attr) {
              if (attr.image_group) {
                var imgs = attr.image_group.split("|");// 多个图片文件是拆分
                imgs.forEach(function (img) {
                  // 订单货物明细
                  var rowAttrNew = common.hashMap();
                  var file_code = common.downloadFileByUrlCommon($, url + img);
                  rowAttrNew.cn_shipment_pod_id = attr.id;
                  rowAttrNew.order_id = rowOrderNew.id;
                  rowAttrNew.order_no = rowOrderNew.order_no;
                  rowAttrNew.attachment = file_code;
                  $.queryService.insert("in_order_attachment", rowAttrNew);// 批量插入数据
                });
              }
            });
            common.update_order_total($, rowOrderNew);
            //   更新国内运单数据的欧洲订单号字段
            $.queryService.createUpdate("tm_shipment").set("in_order_no", rowOrderNew.order_no).set("eu_order_process", "COMPLETED").eq("bl_no", bl.bl_no).eq("eu_stock_type", bl.eu_stock_type).update();
            if (shipmentLineIdList.length > 0) {
              $.queryService.createUpdate("tm_shipment_line").in("id", shipmentLineIdList).set("in_order_no", rowOrderNew.order_no).update();
            }
            if (rowOrderNew.id && rowOrderNew.agent_name && rowOrderNew.agent_id) {
              common.in_order_release_common($, rowOrderNew, null);
              common.send_release_email_to_carrier($, rowOrderNew);
            }
          }
        } else {
          throw common.messageTransport($, "message.cn_shipment_gen_eu_order_in.bl_check", bl.bl_no, "根据BL[{0}]未找到运单。");
        }
    }
    });
}

// 根据国内运单生成EU入库订单
common.cn_shipment_gen_eu_order_stock = function ($, blArray) {
    // 入库订单根据定时任务生成
    // 可先查找出所有未生成入库订单的运单，根据提单号合并，再根据提单号来进行生成入库订单操作，入参未提单号集合
    var shipmentTypeList = common.arrayList();
    shipmentTypeList.add('3');
    shipmentTypeList.add('5');
    shipmentTypeList.add('6');
    shipmentTypeList.add('7');

    var lane_type = "Inbound";
    var uniqueMap = common.hashMap();
    blArray.forEach(function (bl) {
        common.getLogger("***EU日志***").info("海运段运单生成订单bl:" + common.toJson(bl));

        var gpiReal = common.isNullOrEmpty(bl.gpi) ? '' : common.get_customer_pi_real(bl.gpi);
        var uniqueStr = bl.bl_no + gpiReal;
        if (!uniqueMap[uniqueStr]) {
          uniqueMap.put(uniqueStr, 1);
          // 根据提单号查找运单号集合
          var selectBsSql = "select sh.bl_no, sh.id, sh.shipment_no, sh.m_etd, sh.m_atd, sh.bl_port_of_destination, sh.bl_eta, sh.m_eta, sh.m_ata, sh.inco_term, sh.customer_id, sh.customer_name, sh.log_work_group, sh.channel, sh.source_location_name, sh.source_location_id, sh.dest_location_name, sh.dest_location_id, sh.bl_no, sh.total_mw, sh.volume, sh.qty, sh.weight, line.in_order_no, (select count(1) box_count from tri_tm_shipment_line t3 where t3.shipment_no = SH.shipment_no) AS box_count, (select count(1) box_count2 from tri_tm_shipment_loadbox t3 where t3.shipment_no = SH.shipment_no) AS box_count2 from tri_tm_shipment sh left join tri_tm_shipment_line line on line.shipment_id = sh.id where sh.bl_no = '"+ bl.bl_no +"' and line.gpi like '"+ gpiReal +"%' and sh.eu_stock_type = '"+ bl.eu_stock_type +"' and sh.shipment_type in ('3','5','6','7') and line.in_order_no is null"
          logmsg("=========selectBsSql=========" + selectBsSql)
          var shipment_rows = $.queryService.jdbcTemplate.queryForList(selectBsSql)
          // var shipment_rows = $.queryService.select("cn_shipment_query").eq("bl_no", bl.bl_no).eq("eu_stock_type", bl.eu_stock_type).in("shipment_type",shipmentTypeList).isNull("in_order_no").findAll(); // 查询数据
          if (shipment_rows.size() > 0) {// 理论上一定会有数据
            var shipment_no_array = common.arrayList();
            var is_out_line = true;
            for (var index = 0; index < shipment_rows.length; index++) {
              var row = shipment_rows[index];
              common.getLogger("***EU日志***").info("海运段运单生成订单shipmentRow:" + common.toJson(row));
              if (row.box_count > 0 && row.box_count2 > 0) {
                if (row.in_order_no) {
                  // 已生成EU订单的运单不能再次生成
                  throw common.messageTransportArgs($, "message.cn_shipment_gen_eu_order.exist_check", "选择的运单已生成EU订单{0}不能再次生成。", [row.in_order_no]);
                }
                shipment_no_array.add(row.shipment_no);
              }else {
                is_out_line = false;
                break;
              }
            }
            if (is_out_line) {//所有运单存在出库明细则需要新增订单
              common.getLogger("***EU日志***").info("海运段运单生成订单is_out_line:" + is_out_line);
              row = shipment_rows[0];
              // 订单主表数据
              var rowOrderNew = common.hashMap();
              rowOrderNew.data_source = "TMS";// 数据来源固定值
              rowOrderNew.data_source_no = row.bl_no;// 数据来源业务单号取提单号
              rowOrderNew.last_update_date = $.now();
              rowOrderNew.status = "New";
              rowOrderNew.agent_sys_status = "New";
              rowOrderNew.bu = "EUMU";//执行BU默认EUMU
              rowOrderNew.cn_shipment_id = row.id;
              rowOrderNew.cn_shipment_no = row.shipment_no;// 记录国内运单id和单号（随机取一个）
              rowOrderNew.source_port_etd = row.m_etd;// 中国港口预计离港时间//?
              rowOrderNew.etd = row.m_etd;// 中国港口预计离港时间
              rowOrderNew.source_port_atd = row.m_atd;// 中国港口实际离港时间//?
              rowOrderNew.atd = row.m_atd;// 中国港口实际离港时间
              rowOrderNew.bl_port_of_destination = row.bl_port_of_destination;// 提单目的港
              rowOrderNew.bl_eta = row.bl_eta;// 提单预计到港日期
              rowOrderNew.original_eta = row.m_eta;// 原始计划到达时间
              rowOrderNew.eta = row.m_eta;// 计划到达日期
              rowOrderNew.ata = row.m_ata;// 实际到达日期
              rowOrderNew.lane_type = lane_type;// 运输段类型
              rowOrderNew.ori_lane_type = lane_type;// 运输段类型
              rowOrderNew.inco_term = row.inco_term;
              rowOrderNew.customer_id = row.customer_id;
              rowOrderNew.customer_name = row.customer_name;
              // rowOrderNew.agent_id = row.carrier_id;
              // rowOrderNew.agent_name = row.carrier;// 货代
              rowOrderNew.work_group = row.log_work_group;
              rowOrderNew.channel = row.channel.trim().toUpperCase();

              if (bl.eu_stock_type == "RMA") {
                rowOrderNew.channel = "RMA";
                rowOrderNew.agent_name = "HIH INTERNATIONAL LOGISTICS CO., LTD.";
              } else if (bl.eu_stock_type == "BES") {
                rowOrderNew.agent_name = "EASYSENT";
              } else if (bl.eu_stock_type == "BHIH") {
                rowOrderNew.agent_name = "HIH INTERNATIONAL LOGISTICS CO., LTD.";
              } else if (bl.eu_stock_type == "BVMR") {
                rowOrderNew.agent_name = "Van Moer";
              } else if (bl.eu_stock_type == "BNULL") {
                rowOrderNew.agent_name = null;
              }
              else {
                return;
              }
              var agent = common.get_agent_by_name($, rowOrderNew.agent_name);
              if (agent.sucess) {
                rowOrderNew.agent_id = agent.agent_id;
                rowOrderNew.agent_name = agent.agent_name;
              }else {
                rowOrderNew.agent_id = null;
                rowOrderNew.agent_name = null;
              }
              rowOrderNew.order_type = "Module";
              rowOrderNew.business_type = "Stock";// 备货

              // 国内发货港
              var source_port = common.get_port_by_name($, row.source_location_name, row.source_location_id);
              if (source_port.sucess) {
                rowOrderNew.source_port_id = source_port.id;
                rowOrderNew.source_port_name = source_port.name;
                rowOrderNew.source_port_code = source_port.port_code;
              }else {
                rowOrderNew.source_port_id = row.source_location_id;
                rowOrderNew.source_port_name = row.source_location_name;
              }
              // 卸货港
              var discharge_port = common.get_port_by_name($, row.dest_location_name, row.dest_location_id);
              if (discharge_port.sucess) {
                rowOrderNew.discharge_port_id = discharge_port.id;
                rowOrderNew.discharge_port_name = discharge_port.name;
                rowOrderNew.discharge_port_code = discharge_port.code;
                rowOrderNew.source_location_id = discharge_port.id;
                rowOrderNew.source_location_name = discharge_port.name;
                rowOrderNew.sour_location_type = (discharge_port.type == 'port' ? 'Port' : discharge_port.type);
              }else {
                rowOrderNew.discharge_port_id = row.dest_location_id;
                rowOrderNew.discharge_port_name = row.dest_location_name;
                // rowOrderNew.source_location_id = row.dest_location_id;
                // rowOrderNew.source_location_name = discharge_port.name;
                // rowOrderNew.sour_location_type = ;
              }
              rowOrderNew.bl_no = row.bl_no;
              // rowOrderNew.total_mw = row.total_mw;
              // rowOrderNew.total_volume = row.volume;
              // rowOrderNew.total_qty = row.qty;
              // rowOrderNew.total_weight = row.weight;
              rowOrderNew.total_mw = row.total_mw;
              rowOrderNew.total_volume = row.volume;
              rowOrderNew.total_qty = row.qty;
              rowOrderNew.total_weight = row.weight;
              $.queryService.insert("in_order", rowOrderNew);
              // var lines = $.queryService.select("cn_shipment_loadbox_query").in("shipment_no", shipment_no_array).findAll(); // 查询数据
              var lines = $.queryService.select("cn_shipment_line_query").in("shipment_no", shipment_no_array).eq("sh__execute_bu", "CMBU").llike("gpi", gpiReal).findAll(); // 查询数据
              var shipmentLineIdList = common.arrayList();
              lines.forEach(function (line) {
                // 订单货物明细
                var rowLineNew = common.hashMap();
                rowLineNew.order_id = rowOrderNew.id;
                rowLineNew.order_no = rowOrderNew.order_no;
                rowLineNew.cn_shipment_landbox_id = line.id;
                shipmentLineIdList.add(line.id)
                rowLineNew.data_source = rowOrderNew.data_source;
                rowLineNew.last_update_date = $.now();
                rowLineNew.lot_no = line.lot_no;
                rowLineNew.so_no = line.out_so;//外部so
                rowLineNew.so_line_no = line.out_so_line_no;
                rowLineNew.product = line.product_code;
                // rowLineNew.product_category1 = row.category1;
                // rowLineNew.product_category2 = row.category2;
                // rowLineNew.product_category3 = row.category3;
                rowLineNew.power = line.power;
                rowLineNew.pallets = line.pallets;
                rowLineNew.weight = line.net_weight;
                rowLineNew.volumn = line.volume;
                rowLineNew.qty = line.qty;
                rowLineNew.watts = (line.qty * line.power);
                rowLineNew.line_mw = rowLineNew.watts / 1000000;
                // rowLineNew.releases_batch = row.releasesBatch;
                // rowLineNew.qty_per_pallet = row.qty_per_pallet;
                rowLineNew.bl_no = row.bl_no;
                rowLineNew.inter_company_po = line.sh__pi_no;// PO号
                rowLineNew.booking_no = line.sh__booking_no //订舱号
                var m_vsl_voy = line.sh__m_vsl_voy.trim();
                if (m_vsl_voy) {
                  var lo = m_vsl_voy.lastIndexOf("/");
                  if (lo == -1) {
                    lo = m_vsl_voy.lastIndexOf(" ");
                    if (lo == -1) {
                      rowLineNew.ship_name = m_vsl_voy.trim();
                    } else {
                      rowLineNew.ship_name = m_vsl_voy.substring(0, lo).trim();
                      rowLineNew.voyage_number = m_vsl_voy.substring(lo + 1, m_vsl_voy.length).trim();
                    }
                  } else {
                    rowLineNew.ship_name = m_vsl_voy.substring(0, lo).trim();
                    rowLineNew.voyage_number = m_vsl_voy.substring(lo + 1, m_vsl_voy.length).trim();
                  }
                }
                rowLineNew.ship_line = line.sh__m_vsl_voy ? line.sh__shipowner.replace("TRINA.", "") : "";
                rowLineNew.container_type = line.sh__container_no;
                rowLineNew.container_no = line.sh__container_no;
                rowLineNew.seal_no = line.sh__seal_no;
                rowLineNew.cn_source_port_id = rowOrderNew.source_port_id
                rowLineNew.cn_source_port_name = rowOrderNew.source_port_name// 国内发货港
                rowLineNew.cn_source_port_code = rowOrderNew.source_port_code// 国内发货港
                rowLineNew.discharge_port_id = rowOrderNew.discharge_port_id
                rowLineNew.discharge_port_name = rowOrderNew.discharge_port_name// 卸货港
                rowLineNew.discharge_port_code = rowOrderNew.discharge_port_code// 卸货港
                rowLineNew.original_eta = line.sh__m_eta;// 原始预计到达日期
                rowLineNew.latest_eta = line.sh__m_eta;// 最新预计到达日期
                rowLineNew.source_port_etd = line.sh__m_etd;
                rowLineNew.source_port_atd = line.sh__m_atd;
                rowLineNew.customer_pi_no = line.gpi;
                rowLineNew.equipment = line.sh__equipment;
                rowOrderNew.inter_pi_no = row.pi_no;
                rowOrderNew.customer_pi_no = row.pi_no;
                rowOrderNew.customer_pi_real = common.isNullOrEmpty(line.gpi) ? '' : common.get_customer_pi_real(line.gpi);
                $.queryService.insert("in_order_line", rowLineNew);// 批量插入数据
              });
              $.queryService.update("in_order", rowOrderNew);// 更新整行数据
              var url = $.getStringPreference("Phase4Host", "http://172.22.2.118:8080") + "/handler/fileDownload?path=";
              var attrs = $.queryService.select("tm_lw_pod").eq("shipment_no", row.shipment_no).findAll(); // 查询数据
              attrs.forEach(function (attr) {
                if (attr.image_group) {
                  var imgs = attr.image_group.split("|");// 多个图片文件是拆分
                  imgs.forEach(function (img) {
                    // 订单货物明细
                    var rowAttrNew = common.hashMap();
                    var file_code = common.downloadFileByUrlCommon($, url + img);
                    rowAttrNew.cn_shipment_pod_id = attr.id;
                    rowAttrNew.order_id = rowOrderNew.id;
                    rowAttrNew.order_no = rowOrderNew.order_no;
                    rowAttrNew.attachment = file_code;
                    $.queryService.insert("in_order_attachment", rowAttrNew);// 批量插入数据
                  });
                }
              });
              common.update_order_total($, rowOrderNew);
              //   更新国内运单数据的欧洲订单号字段
              $.queryService.createUpdate("tm_shipment").set("in_order_no", rowOrderNew.order_no).set("eu_order_process", "COMPLETED").eq("bl_no", bl.bl_no).eq("eu_stock_type", bl.eu_stock_type).update();
              if (shipmentLineIdList.length > 0) {
                $.queryService.createUpdate("tm_shipment_line").in("id", shipmentLineIdList).set("in_order_no", rowOrderNew.order_no).update();
              }
              if (rowOrderNew.id && rowOrderNew.agent_name && rowOrderNew.agent_id) {
                common.in_order_release_common($, rowOrderNew, null);
                common.send_release_email_to_carrier($, rowOrderNew);
                var returnMap = common.hashMap();
                returnMap = common.eu_inbound_order_send_email($, rowOrderNew, null, null);
                emailFlag = returnMap.emailFlag
                $.queryService.createUpdate("in_order").set("email_flag", emailFlag).eq("id", rowOrderNew.id).update();
              }
            }
          } else {
            throw common.messageTransport($, "message.cn_shipment_gen_eu_order_in.bl_check", bl.bl_no, "根据BL[{0}]未找到运单。");
          }
        }
    });
}

//手动生成直发订单
actions.createEuDirectOrderActions = function($,namespace, request, response) {
  logmsg("===========createEuDirectOrderActions========开始");
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=======rows=======" + rows);
  logmsg("=======aux=======" + aux);

  var bl_no = aux.bl_no
  if (common.isNullOrEmpty(bl_no)) {
    throw '请输入提单号操作'
  }

  var sql = "select sh.bl_no,eu_stock_type,line.gpi from tri_tm_shipment sh left join tri_tm_shipment_line line on line.shipment_id = sh.id where rownum <= 2000 and sh.eu_order_process = 'NEW' and sh.eu_order_stock = 'Y' and oversea_order_type = 'euDirect' and shipment_type in ('3','5','6','7') and sh.BL_NO not in(select distinct t1.bl_no from tri_tm_shipment t1 where t1.oversea_order_type = 'euDirect' and t1.shipment_type in ('3','5','6','7') and not exists ( select 1 from tri_tm_shipment_line b1 where b1.shipment_no = t1.shipment_no)) and sh.bl_no = '"+ bl_no +"' GROUP by sh.bl_no,eu_stock_type,line.gpi";
  var blRows = $.jdbcTemplate.queryForList(sql); // 查询四期运单数据

  if (common.isNullOrEmpty(blRows) || blRows.length <= 0) {
    throw '未找到有效数据，无法生成订单'
  }
  common.cn_shipment_gen_eu_order_direct($, blRows);
  logmsg("===========createEuDirectOrderActions========结束");
}

//手动生成备货订单
actions.createEuInboundOrderActions = function($,namespace, request, response) {
  logmsg("===========createEuInboundOrderActions========开始");
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=======rows=======" + rows);
  logmsg("=======aux=======" + aux);

  var bl_no = aux.bl_no
  if (common.isNullOrEmpty(bl_no)) {
    throw '请输入提单号操作'
  }

  var sql = "select sh.bl_no,eu_stock_type,line.gpi from tri_tm_shipment sh left join tri_tm_shipment_line line on line.shipment_id = sh.id where rownum <= 2000 and sh.eu_order_process = 'NEW' and sh.eu_order_stock = 'Y' and oversea_order_type in ('euRmaInbound','euInbound') and shipment_type in ('3','5','6','7') and sh.BL_NO not in(select distinct t1.bl_no from tri_tm_shipment t1 where t1.oversea_order_type in ('euRmaInbound','euInbound') and t1.shipment_type in ('3','5','6','7') and not exists ( select 1 from tri_tm_shipment_line b1 where b1.shipment_no = t1.shipment_no)) and sh.bl_no = '"+ bl_no +"' GROUP by sh.bl_no,eu_stock_type,line.gpi";
  var blRows = $.jdbcTemplate.queryForList(sql); // 查询四期运单数据

  if (common.isNullOrEmpty(blRows) || blRows.length <= 0) {
    throw '未找到有效数据，无法生成订单'
  }
  common.cn_shipment_gen_eu_order_stock($, blRows);
  logmsg("===========createEuInboundOrderActions========结束");
}
