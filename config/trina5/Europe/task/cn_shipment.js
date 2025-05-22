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
        if (!common.isNullOrEmpty(sales_area) && sales_area.toString().indexOf("EU") >= 0) {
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
        if (!common.isNullOrEmpty(sales_area) && sales_area.toString().indexOf("EU") >= 0) {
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
  var sql = "select sh.bl_no,eu_stock_type from tri_tm_shipment sh where rownum <= 2000 and sh.eu_order_process = 'NEW' and sh.eu_order_stock = 'Y' and oversea_order_type in ('euRmaInbound','euInbound') and shipment_type in ('3','5','6','7') and sh.BL_NO not in(select distinct t1.bl_no from tri_tm_shipment t1 where t1.oversea_order_type in ('euRmaInbound','euInbound') and t1.shipment_type in ('3','5','6','7') and not exists ( select 1 from tri_tm_shipment_loadbox b1 where b1.shipment_no = t1.shipment_no)) GROUP by sh.bl_no,eu_stock_type";
  var blRows = $.jdbcTemplate.queryForList(sql); // 查询四期运单数据
  // common.getLogger("***EU日志***").info("海运段运单生成订单blRows:" + common.toJson(blRows));
  common.cn_shipment_gen_eu_order_stock($, blRows);
}
tasks.createEuInboundOrderTasks.transaction = true;//加入事务控制

//四期运单生成欧洲直发订单
tasks.createEuDirectOrderTasks = function($, taskContext, args){
  var sql = "select sh.bl_no,eu_stock_type from tri_tm_shipment sh where rownum <= 2000 and sh.eu_order_process = 'NEW' and sh.eu_order_stock = 'Y' and oversea_order_type = 'euDirect' and shipment_type in ('3','5','6','7') and sh.BL_NO not in(select distinct t1.bl_no from tri_tm_shipment t1 where t1.oversea_order_type = 'euDirect' and t1.shipment_type in ('3','5','6','7') and not exists ( select 1 from tri_tm_shipment_loadbox b1 where b1.shipment_no = t1.shipment_no)) GROUP by sh.bl_no,eu_stock_type";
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
    blArray.forEach(function (bl) {
        common.getLogger("***EU日志***").info("海运段运单生成订单bl:" + common.toJson(bl));
        // 根据提单号查找运单号集合
        var shipment_rows = $.queryService.select("cn_shipment_query").eq("bl_no", bl.bl_no).eq("eu_stock_type", bl.eu_stock_type).in("shipment_type",shipmentTypeList).isNull("in_order_no").findAll(); // 查询数据
        if (shipment_rows.size() > 0) {// 理论上一定会有数据
            var shipment_no_array = common.arrayList();
            var is_out_line = true;
            for (var index = 0; index < shipment_rows.length; index++) {
                var row = shipment_rows[index];
                common.getLogger("***EU日志***").info("海运段运单生成订单shipmentRow:" + common.toJson(row));
                if (row.box_count > 0) {
                    if (row.in_order_no) {
                        // 已生成EU订单的运单不能再次生成
                        throw common.messageTransportArgs($, "message.cn_shipment_gen_eu_order.exist_check", "选择的运单已生成EU订单{0}不能再次生成。", [row.in_order_no]);
                    }
                    shipment_no_array.add(row.shipment_no);
                }
                else {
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
                var source_port = common.get_port_by_name($, row.source_location_name);
                if (source_port.sucess) {
                    rowOrderNew.source_port_id = source_port.id;
                    rowOrderNew.source_port_name = source_port.name;
                }
                else {
                    rowOrderNew.source_port_id = row.source_location_id;
                    rowOrderNew.source_port_name = source_port.name;
                }
                // 卸货港
                var discharge_port = common.get_port_by_name($, row.dest_location_name);
                if (discharge_port.sucess) {
                    rowOrderNew.discharge_port_id = discharge_port.id;
                    rowOrderNew.discharge_port_name = discharge_port.name;
                    rowOrderNew.source_location_id = discharge_port.id;
                    rowOrderNew.source_location_name = discharge_port.name;
                    // rowOrderNew.sour_location_type = ;
                }
                else {
                    rowOrderNew.discharge_port_id = row.dest_location_id;
                    rowOrderNew.discharge_port_name = discharge_port.name;
                    // rowOrderNew.source_location_id = row.dest_location_id;
                    // rowOrderNew.source_location_name = discharge_port.name;
                    // rowOrderNew.sour_location_type = ;
                }
                rowOrderNew.bl_no = row.bl_no;
                rowOrderNew.total_mw = row.total_mw;
                rowOrderNew.total_volume = row.total_volumn;
                rowOrderNew.total_qty = row.total_qty;
                rowOrderNew.total_weight = row.total_weight;
                $.queryService.insert("in_order", rowOrderNew);
                var lines = $.queryService.select("cn_shipment_loadbox_query").in("shipment_no", shipment_no_array).findAll(); // 查询数据
                lines.forEach(function (line) {
                    // 订单货物明细
                    var rowLineNew = common.hashMap();
                    rowLineNew.order_id = rowOrderNew.id;
                    rowLineNew.order_no = rowOrderNew.order_no;
                    rowLineNew.cn_shipment_landbox_id = line.id;
                    rowLineNew.data_source = rowOrderNew.data_source;
                    rowLineNew.last_update_date = $.now();
                    rowLineNew.lot_no = line.lot_no;
                    rowLineNew.so_no = line.so;
                    rowLineNew.so_line_no = line.so_line;
                    rowLineNew.product = line.type;
                    // rowLineNew.product_category1 = row.category1;
                    // rowLineNew.product_category2 = row.category2;
                    // rowLineNew.product_category3 = row.category3;
                    rowLineNew.power = line.power;
                    rowLineNew.pallets = line.pkgs;
                    rowLineNew.weight = line.gw;
                    rowLineNew.volumn = line.volumn;
                    rowLineNew.qty = line.qty;
                    rowLineNew.watts = line.total_vol || (line.qty * line.power);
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
                    rowLineNew.container_type = line.container_no;
                    rowLineNew.container_no = line.container_no;
                    rowLineNew.seal_no = line.sh__seal_no;
                    rowLineNew.cn_source_port_id = rowOrderNew.source_port_id
                    rowLineNew.cn_source_port_name = rowOrderNew.source_port_name// 国内发货港
                    rowLineNew.original_eta = line.sh__m_eta;// 原始预计到达日期
                    rowLineNew.latest_eta = line.sh__m_eta;// 最新预计到达日期
                    rowLineNew.source_port_etd = line.sh__m_etd;
                    rowLineNew.source_port_atd = line.sh__m_atd;
                    //pi号任取一个
                    rowLineNew.customer_pi_no = line.pi_number;
                    rowOrderNew.customer_pi_no = line.pi_number;
                    rowOrderNew.customer_pi_real = common.get_customer_pi_real(line.pi_number);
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
                if (rowOrderNew.id && rowOrderNew.agent_name && rowOrderNew.agent_id) {
                    common.in_order_release_common($, rowOrderNew, null);
                    common.send_release_email_to_carrier($, rowOrderNew);
                }
            }
        } else {
            throw common.messageTransport($, "message.cn_shipment_gen_eu_order_in.bl_check", bl.bl_no, "根据BL[{0}]未找到运单。");
        }
    });
}

// 根据欧洲运单生成入库订单--弃用
tasks.cn_shipment_gen_eu_order = function ($, taskContext, args) {
    // 总体方案：
    // （1）标记运单的备货状态和备货类型
    // （2）按提单号和备货类型分组运单
    // （3）不同提单号、不同备货类型生成不同的欧洲订单
    // （4）处理欧洲订单字段和发放

    // 先更新需备货标记，独立事务。
    $.doInNewTransactionWithoutResult(function (status) {
        // 更新无需备货数据：客户名称字段（不包含【RMA】和【备货】）或者包含【虚拟】，或销售区域为非EU、RMA，或销售类型非【Distribution】和【Utility】，或非海运段的数据，
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "N").eq("is_old_system", "1").eq("eu_order_stock", "A").and("((upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%备货%')or customer_name LIKE '%虚拟%' or sales_area not in ('EU','RMA')  or shipment_type <> '3')").update();// 更新无需备货数据
        // 更新无需备货数据：客户名称字段包含【备货】字符串，且销售类型不为【Distribution】或【Utility】，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "N").eq("is_old_system", "1").eq("eu_order_stock", "A").eq("sales_area", "EU").eq("shipment_type", "3").and("customer_name LIKE '%备货%' and upper(channel) not in ( 'DISTRIBUTION','UTILITY' ) ").update();// 更新无需备货数据
        // 更新需备货数据：[（客户名称字段包含【RMA】或【备货】字符串，且销售类型为【Distribution】或【Utility】，且销售区域为欧洲eu）或者销售区域为欧洲RMA，且目的地含ROTTERDAM],且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "Y").set("eu_stock_type", "A").eq("is_old_system", "1").eq("eu_order_stock", "A").eq("shipment_type", "3").and("((upper(customer_name) LIKE '%RMA%' or customer_name LIKE '%备货%' ) and upper(channel) in ( 'DISTRIBUTION','UTILITY' )) or (sales_area='RMA' and upper(dest_location_name) like '%ROTTERDAM%')").update();// 更新需备货数据
        // RMA：销售区域为欧洲RMA，且目的地含ROTTERDAM，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "RMA").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "RMA").eq("shipment_type", "3").and("upper(dest_location_name) like '%ROTTERDAM%'").update();// 更新需备货数据
        // RMA：客户名称字段包含【RMA】字符串，且销售类型为【Distribution】或【Utility】，且销售区域为欧洲eu，且为海运段的数据
        var rmaArr = $.queryService.select("tm_shipment").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) LIKE '%RMA%'  and upper(channel) in ( 'DISTRIBUTION','UTILITY'))").findAll(); // 查询数据
        var pattern = /[\u4e00-\u9fff]RMA[\u4e00-\u9fff]/;//RMA两边需为中文校验正则表达式
        rmaArr.forEach(function (rma) {
            if (pattern.test(rma.customer_name.toUpperCase())) {// 满足RMA两边需为中文
                $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "RMA").eq("id", rma.id).update();// 更新需备货数据RMA
            } else {
                $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "N").eq("id", rma.id).update();// 无需备货
            }
        });

        // Utility：客户名称字段不包含【RMA】、不包含【虚拟】、包含【备货】，且销售类型为【Utility】，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BES").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%虚拟%' and customer_name LIKE '%备货%' and upper(channel) = 'UTILITY')").update();// 更新需备货数据
        // Distribution-HIH：客户名称字段不包含【RMA】、不包含【虚拟】、包含【备货】，且销售类型为【DISTRIBUTION】，目的地为ROTTERDAM或KOPER，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BHIH").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%虚拟%' and customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and (upper(dest_location_name) like '%ROTTERDAM%' or upper(dest_location_name) like '%KOPER%'))").update();// 更新需备货数据
        // Distribution-VMR：客户名称字段不包含【RMA】、不包含【虚拟】、包含【备货】，且销售类型为【DISTRIBUTION】，目的地为ANTWERP，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BVMR").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%虚拟%' and customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and upper(dest_location_name) like '%ANTWERP%')").update();// 更新需备货数据
        // Distribution-空：客户名称字段不包含【RMA】、不包含【虚拟】、包含【备货】，且销售类型为【DISTRIBUTION】，目的地非ROTTERDAM、KOPER和ANTWERP，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BNULL").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%虚拟%' and customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and upper(dest_location_name) not like '%ROTTERDAM%' and upper(dest_location_name) not like '%KOPER%' and upper(dest_location_name) not like '%ANTWERP%')").update();// 更新需备货数据
        // 不满足条件的无需生成备货单(针对虚拟备货)
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "N").eq("is_old_system", "1").eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("upper(channel) NOT IN ('DISTRIBUTION','UTILITY')").update();// 更新需备货数据
    }, 30000);

    // 先查询系统中所有未处理的提单
    // 查询老系统，且需备货，且未生成欧洲订单提单数据
    var sql = "select sh.bl_no,eu_stock_type from tri_tm_shipment sh where rownum <= 2000 and sh.eu_order_process = 'NEW' and sh.eu_order_stock = 'Y' and sh.BL_NO not in(select distinct t1.bl_no from tri_tm_shipment t1 where t1.sales_area in('EU','RMA') and t1.shipment_type = '3' and not exists ( select 1 from tri_tm_shipment_loadbox b1 where b1.shipment_no = t1.shipment_no)) GROUP by sh.bl_no,eu_stock_type";
    var blRows = $.jdbcTemplate.queryForList(sql); // 查询运单数据
    // common.getLogger("***EU日志***").info("海运段运单生成订单blRows:" + common.toJson(blRows));
    common.cn_shipment_gen_eu_order_stock($, blRows);

}
tasks.cn_shipment_gen_eu_order.transaction = true;//加入事务控制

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
    blArray.forEach(function (bl) {
        common.getLogger("***EU日志***").info("海运段运单生成订单bl:" + common.toJson(bl));
        // 根据提单号查找运单号集合
        var shipment_rows = $.queryService.select("cn_shipment_query").eq("bl_no", bl.bl_no).eq("eu_stock_type", bl.eu_stock_type).in("shipment_type",shipmentTypeList).isNull("in_order_no").findAll(); // 查询数据
        if (shipment_rows.size() > 0) {// 理论上一定会有数据
            var shipment_no_array = common.arrayList();
            var is_out_line = true;
            for (var index = 0; index < shipment_rows.length; index++) {
                var row = shipment_rows[index];
                common.getLogger("***EU日志***").info("海运段运单生成订单shipmentRow:" + common.toJson(row));
                if (row.box_count > 0) {
                    if (row.in_order_no) {
                        // 已生成EU订单的运单不能再次生成
                        throw common.messageTransportArgs($, "message.cn_shipment_gen_eu_order.exist_check", "选择的运单已生成EU订单{0}不能再次生成。", [row.in_order_no]);
                    }
                    shipment_no_array.add(row.shipment_no);
                }
                else {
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
                var source_port = common.get_port_by_name($, row.source_location_name);
                if (source_port.sucess) {
                    rowOrderNew.source_port_id = source_port.id;
                    rowOrderNew.source_port_name = source_port.name;
                }
                else {
                    rowOrderNew.source_port_id = row.source_location_id;
                    rowOrderNew.source_port_name = source_port.name;
                }
                // 卸货港
                var discharge_port = common.get_port_by_name($, row.dest_location_name);
                if (discharge_port.sucess) {
                    rowOrderNew.discharge_port_id = discharge_port.id;
                    rowOrderNew.discharge_port_name = discharge_port.name;
                    rowOrderNew.source_location_id = discharge_port.id;
                    rowOrderNew.source_location_name = discharge_port.name;
                    // rowOrderNew.sour_location_type = ;
                }
                else {
                    rowOrderNew.discharge_port_id = row.dest_location_id;
                    rowOrderNew.discharge_port_name = discharge_port.name;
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
                rowOrderNew.total_volume = row.total_volumn;
                rowOrderNew.total_qty = row.total_qty;
                rowOrderNew.total_weight = row.total_weight;
                $.queryService.insert("in_order", rowOrderNew);
                var lines = $.queryService.select("cn_shipment_loadbox_query").in("shipment_no", shipment_no_array).findAll(); // 查询数据
                lines.forEach(function (line) {
                    // 订单货物明细
                    var rowLineNew = common.hashMap();
                    rowLineNew.order_id = rowOrderNew.id;
                    rowLineNew.order_no = rowOrderNew.order_no;
                    rowLineNew.cn_shipment_landbox_id = line.id;
                    rowLineNew.data_source = rowOrderNew.data_source;
                    rowLineNew.last_update_date = $.now();
                    rowLineNew.lot_no = line.lot_no;
                    rowLineNew.so_no = line.so;
                    rowLineNew.so_line_no = line.so_line;
                    rowLineNew.product = line.type;
                    // rowLineNew.product_category1 = row.category1;
                    // rowLineNew.product_category2 = row.category2;
                    // rowLineNew.product_category3 = row.category3;
                    rowLineNew.power = line.power;
                    rowLineNew.pallets = line.pkgs;
                    rowLineNew.weight = line.gw;
                    rowLineNew.volumn = line.volumn;
                    rowLineNew.qty = line.qty;
                    rowLineNew.watts = line.total_vol || (line.qty * line.power);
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
                    rowLineNew.container_type = line.container_no;
                    rowLineNew.container_no = line.container_no;
                    rowLineNew.seal_no = line.sh__seal_no;
                    rowLineNew.cn_source_port_id = rowOrderNew.source_port_id
                    rowLineNew.cn_source_port_name = rowOrderNew.source_port_name// 国内发货港
                    rowLineNew.original_eta = line.sh__m_eta;// 原始预计到达日期
                    rowLineNew.latest_eta = line.sh__m_eta;// 最新预计到达日期
                    rowLineNew.source_port_etd = line.sh__m_etd;
                    rowLineNew.source_port_atd = line.sh__m_atd;
                    rowLineNew.customer_pi_no = line.pi_number;
                    rowOrderNew.customer_pi_no = line.pi_number;
                    rowOrderNew.customer_pi_real = common.get_customer_pi_real(line.pi_number);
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
                if (rowOrderNew.id && rowOrderNew.agent_name && rowOrderNew.agent_id) {
                    common.in_order_release_common($, rowOrderNew, null);
                    common.send_release_email_to_carrier($, rowOrderNew);
                }
            }
        } else {
            throw common.messageTransport($, "message.cn_shipment_gen_eu_order_in.bl_check", bl.bl_no, "根据BL[{0}]未找到运单。");
        }
    });
}

// 根据国内运单生产EU入库订单-按钮方法--弃用
actions.cn_shipment_gen_eu_inbound_order = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    if (rows.size() > 0) {
        var row = rows[0];
        if (row.is_old_system != "1") {
            throw "非老系统数据";
        }
        if (row.sales_area != "EU") {
            throw "非欧洲数据";
        }
        if (row.shipment_type != "3") {
            throw "非海运段数据";
        }
        if (row.channel.toUpperCase() != "DISTRIBUTION" && row.channel != "UTILITY") {
            throw "channel非DISTRIBUTION、UTILITY数据";
        }
        var pattern = /[\u4e00-\u9fff]RMA[\u4e00-\u9fff]/;//RMA两边需为中文校验正则表达式
        if (!pattern.test(row.customer_name.toUpperCase()) && row.customer_name.indexOf("备货") == -1) {
            throw "客户名称不含RMA、备货";
        }

        common.getLogger("***日志示例***").info("row:" + common.toJson(row));
        // 更新无需备货数据：客户名称字段不包含【RMA】和【备货】字符串，或销售区域为非EU，或销售类型非【Distribution】和【Utility】，或非海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "N").eq("bl_no", row.bl_no).eq("is_old_system", "1").eq("eu_order_stock", "A").and("((upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%备货%')or customer_name LIKE '%虚拟%' or sales_area not in ('EU','RMA') or upper(channel) not in ( 'DISTRIBUTION','UTILITY' ) or shipment_type <> '3')").update();// 更新无需备货数据

        // 更新需备货数据：客户名称字段包含【RMA】或【备货】字符串，且销售类型为【Distribution】或【Utility】，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "Y").set("eu_stock_type", "A").eq("bl_no", row.bl_no).eq("is_old_system", "1").eq("eu_order_stock", "A").eq("sales_area", "EU").eq("shipment_type", "3").and("((upper(customer_name) LIKE '%RMA%' or customer_name LIKE '%备货%' or (sales_area='RMA' and upper(dest_location_name) like '%ROTTERDAM%')) and upper(channel) in ( 'DISTRIBUTION','UTILITY' ))").update();// 更新需备货数据



        // RMA：客户名称字段包含【RMA】字符串，且销售类型为【Distribution】或【Utility】，且销售区域为欧洲eu，且为海运段的数据
        // $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "RMA").eq("is_old_system", "1").eq("bl_no", row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) LIKE '%RMA%'  and upper(channel) in ( 'DISTRIBUTION','UTILITY' ) )").update();// 更新需备货数据

        // RMA比较特殊，需要进行单词边界校验
        var rmaArr = $.queryService.select("tm_shipment").eq("is_old_system", "1").eq("bl_no", row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) LIKE '%RMA%'  and upper(channel) in ( 'DISTRIBUTION','UTILITY' ) )").findAll(); // 查询数据

        rmaArr.forEach(function (rma) {
            if (pattern.test(rma.customer_name.toUpperCase())) {// 满足RMA两边需为中文
                $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "RMA").eq("id", rma.id).update();// 更新需备货数据RMA
            } else {
                $.queryService.createUpdate("tm_shipment").set("eu_order_stock", "N").eq("id", rma.id).update();// 无需备货
            }
        });

        // Utility：客户名称字段包含【备货】字符串，且销售类型为【Utility】，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BES").eq("is_old_system", "1").eq("bl_no", row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%虚拟%' and customer_name LIKE '%备货%' and upper(channel) = 'UTILITY')").update();// 更新需备货数据
        // Distribution-HIH：客户名称字段包含【备货】字符串，且销售类型为【DISTRIBUTION】，目的地为ROTTERDAM或KOPER，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BHIH").eq("is_old_system", "1").eq("bl_no", row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%虚拟%' and customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and (upper(dest_location_name) like '%ROTTERDAM%' or upper(dest_location_name) like '%KOPER%'))").update();// 更新需备货数据
        // Distribution-VMR：客户名称字段包含【备货】字符串，且销售类型为【DISTRIBUTION】，目的地为ANTWERP，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BVMR").eq("is_old_system", "1").eq("bl_no", row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%虚拟%' and customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and upper(dest_location_name) like '%ANTWERP%')").update();// 更新需备货数据
        // Distribution-空：客户名称字段包含【备货】字符串，且销售类型为【DISTRIBUTION】，目的地非ROTTERDAM、KOPER和ANTWERP，且销售区域为欧洲eu，且为海运段的数据
        $.queryService.createUpdate("tm_shipment").set("eu_stock_type", "BNULL").eq("is_old_system", "1").eq("bl_no", row.bl_no).eq("eu_stock_type", "A").eq("eu_order_stock", "Y").eq("sales_area", "EU").eq("shipment_type", "3").and("(upper(customer_name) not LIKE '%RMA%' and customer_name not LIKE '%虚拟%' and customer_name LIKE '%备货%' and upper(channel) = 'DISTRIBUTION' and upper(dest_location_name) not like '%ROTTERDAM%' and upper(dest_location_name) not like '%KOPER%' and upper(dest_location_name) not like '%ANTWERP%')").update();// 更新需备货数据
        var sql = "select sh.bl_no,eu_stock_type from tri_tm_shipment sh where sh.bl_no = '" + row.bl_no + "' and sh.eu_order_process = 'NEW' and sh.eu_order_stock = 'Y' and sh.bl_no not in(select distinct t1.bl_no from tri_tm_shipment t1 where t1.sales_area in('EU','RMA') and t1.shipment_type = '3' and not exists ( select 1 from tri_tm_shipment_loadbox b1 where b1.shipment_no = t1.shipment_no)) GROUP by sh.bl_no,eu_stock_type";
        var blRows = $.jdbcTemplate.queryForList(sql); // 查询运单数据
        common.getLogger("***EU日志***").info("海运段运单生成订单blRows:" + common.toJson(blRows));
        common.cn_shipment_gen_eu_order_stock($, blRows);

    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 根据国内运单生产EU直发订单-按钮方法--弃用
actions.cn_shipment_gen_eu_direct_order = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var sh_no_array = common.arrayList();
    if (rows.size() > 0) {
        var sh_no_array = common.arrayList();// 存放shipment_no
        var pattern = /[\u4e00-\u9fff]RMA[\u4e00-\u9fff]/;//RMA两边需为中文校验正则表达式
        rows.forEach(function (row) {
            // 客户名称包含“RMA”(RMA两边需为中文），或者包含“备货”的同时不包含“虚拟”
            if (pattern.test(row.customer_name.toUpperCase()) || (row.customer_name.indexOf("备货") > -1 && row.customer_name.indexOf("虚拟") == -1)) {
                throw common.messageTransportArgs($, "common.cn_shipment_gen_eu_direct_order.rma_check", "运单【{0}】包含“RMA”或“备货”，不能生成直发订单", [row.shipment_no])
            }
            sh_no_array.add(row.shipment_no);
        });
        // 查找所有出库结果，并搜集出库结果中的PI号
        var boxRows = $.queryService.select("cn_shipment_loadbox_query").in("shipment_no", sh_no_array).findAll(); // 查找所有出库结果
        var piArray = common.arrayList();// 存放不同的PI
        boxRows.forEach(function (boxRow) {
            common.getLogger("***日志***").info("boxRow:" + common.toJson(boxRow));
            var pi_real = common.get_customer_pi_real(boxRow.pi_number);
            common.getLogger("***日志***").info("pi_real:" + common.toJson(pi_real));
            if (piArray.indexOf(pi_real) == -1) {
                piArray.add(pi_real);
            }
        });


        common.getLogger("***日志***").info("piArray:" + common.toJson(piArray));
        // 逐条PI处理
        piArray.forEach(function (pi_real) {
            var piboxRows = $.queryService.select("cn_shipment_loadbox_query").in("shipment_no", sh_no_array).like("pi_number", pi_real).findAll(); // 查找所有出库结果
            common.getLogger("***日志***").info("piboxRows:" + common.toJson(piboxRows));
            common.cn_shipment_insert_direct($, piboxRows);
        });
    }
    response.code = "refresh";
    response.message = common.messageTransport($, "common.message.success", "操作完成");
}

// 根据国内运单生成EU订单--弃用
// rows,运单出库明细--弃用
common.cn_shipment_insert_direct = function ($, rows) {
    if (rows.size() == 0) {
        return;
    }
    var row = rows[0];
    // 订单主表数据
    var rowOrderNew = common.hashMap();
    rowOrderNew.data_source = "TMS";// 数据来源固定值
    rowOrderNew.data_source_no = row.bl_no;// 数据来源业务单号取提单号
    rowOrderNew.last_update_date = $.now();
    rowOrderNew.status = "New";
    rowOrderNew.agent_sys_status = "New";
    rowOrderNew.bu = "EUMU";//执行BU默认EUMU
    rowOrderNew.cn_shipment_id = row.sh__id;
    rowOrderNew.cn_shipment_no = row.shipment_no;// 记录国内运单id和单号（随机取一个）
    rowOrderNew.source_port_etd = row.sh__m_etd;// 中国港口预计离港时间
    rowOrderNew.source_port_atd = row.sh__m_atd;// 中国港口实际离港时间
    rowOrderNew.lane_type = "direct";// 运输段类型
    rowOrderNew.ori_lane_type = "direct";// 运输段类型
    rowOrderNew.inco_term = row.sh__inco_term;
    rowOrderNew.customer_id = row.sh__customer_id;
    rowOrderNew.customer_name = row.sh__customer_name;
    // rowOrderNew.agent_id = row.carrier_id;
    // rowOrderNew.agent_name = row.carrier;// 货代
    rowOrderNew.work_group = row.sh__log_work_group;
    rowOrderNew.channel = row.sh__channel.trim().toUpperCase();
    rowOrderNew.order_type = "Module";
    rowOrderNew.business_type = row.sh__sales_area;// 备货
    // 国内发货港
    var source_port = common.get_port_by_name($, row.sh__source_location_name);
    if (source_port.sucess) {
        rowOrderNew.source_port_id = source_port.id;
        rowOrderNew.source_port_name = source_port.name;
    }
    else {
        rowOrderNew.source_port_id = row.source_location_id;
        rowOrderNew.source_port_name = source_port.name;
    }
    // 卸货港
    var discharge_port = common.get_port_by_name($, row.sh__dest_location_name);
    if (discharge_port.sucess) {
        rowOrderNew.discharge_port_id = discharge_port.id;
        rowOrderNew.discharge_port_name = discharge_port.name;
    }
    else {
        rowOrderNew.discharge_port_id = row.dest_location_id;
        rowOrderNew.discharge_port_name = discharge_port.name;
    }
    rowOrderNew.bl_no = row.sh__bl_no;
    rowOrderNew.customer_pi_no = row.pi_number;
    rowOrderNew.customer_pi_real = common.get_customer_pi_real(row.pi_number);
    // rowOrderNew.total_mw = row.total_mw;
    // rowOrderNew.total_volume = row.volume;
    // rowOrderNew.total_qty = row.qty;
    // rowOrderNew.total_weight = row.weight;
    $.queryService.insert("in_order", rowOrderNew);

    common.getLogger("***日志***").info("rowOrderNew:" + common.toJson(rowOrderNew));
    rows.forEach(function (line) {
        common.getLogger("***日志***").info("line:" + common.toJson(line));
        // 订单货物明细
        var rowLineNew = common.hashMap();
        rowLineNew.order_id = rowOrderNew.id;
        rowLineNew.order_no = rowOrderNew.order_no;
        rowLineNew.cn_shipment_landbox_id = line.id;
        rowLineNew.data_source = rowOrderNew.data_source;
        rowLineNew.last_update_date = $.now();
        rowLineNew.lot_no = line.lot_no;
        rowLineNew.so_no = line.so;
        rowLineNew.so_line_no = line.so_line;
        rowLineNew.product = line.type;
        // rowLineNew.product_category1 = row.category1;
        // rowLineNew.product_category2 = row.category2;
        // rowLineNew.product_category3 = row.category3;
        rowLineNew.power = line.power;
        rowLineNew.pallets = line.pkgs;
        rowLineNew.weight = line.gw;
        rowLineNew.volumn = line.volumn;
        rowLineNew.qty = line.qty;
        rowLineNew.watts = line.total_vol || (line.qty * line.power);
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
        rowLineNew.container_type = line.container_no;
        rowLineNew.container_no = line.container_no;
        rowLineNew.seal_no = line.sh__seal_no;
        rowLineNew.cn_source_port_id = rowOrderNew.source_port_id
        rowLineNew.cn_source_port_name = rowOrderNew.source_port_name// 国内发货港
        rowLineNew.original_eta = line.sh__m_eta;// 原始预计到达日期
        rowLineNew.latest_eta = line.sh__m_eta;// 最新预计到达日期
        rowLineNew.source_port_etd = line.sh__m_etd;
        rowLineNew.source_port_atd = line.sh__m_atd;
        rowLineNew.customer_pi_no = line.pi_number;
        $.queryService.insert("in_order_line", rowLineNew);// 批量插入数据
        $.queryService.createUpdate("tm_shipment").set("in_order_no", rowOrderNew.order_no).set("eu_order_process", "COMPLETED").eq("shipment_no", line.shipment_no).update();// 更新国内运单数据的欧洲订单号字段
    });
    common.update_order_total($, rowOrderNew);
}
