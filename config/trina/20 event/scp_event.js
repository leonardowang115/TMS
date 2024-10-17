function logmsg(msg) {
  common.getLogger("**********scp_event.js**********").info(msg);
}

//删除发货通知明细之前
eventHandlers.delete_shipping_advice_query_before = function ($, event) {
    var data = event.data.data;
    var logger=common.getLogger("********delete_shipping_advice_query_before********")
    var lines=data.line.rows
    //判断基础订单明细中是否存在
    var flag=false
    for (var i = 0; i < lines.length; i++) {
        var shipping_advice_line_gid=lines[i].shipping_advice_line_gid
        var order_base_list=$.queryService.select("order_base_line").eq("shipping_advice_line_gid",shipping_advice_line_gid).findAll()
        if (order_base_list.length>0){
            flag=true
        }
    }
    if (flag){
        throw '存在基础订单明细,不能删除'
    }
    //删除原始数据明细
    $.queryService.delete("shipping_advice_line2").eq("shipping_advice_gid",data.header.shipping_advice_gid).execute();
    $.queryService.delete("pickup_vehicle").eq("shipping_advice_gid",data.header.shipping_advice_gid).execute();
}
//导入发货通知之前
eventHandlers.import_shipping_advice_before = function ($, event) {
    var data = event.data.data;
    var logger=common.getLogger("********import_shipping_advice_before********")
    var lines=data.line.rows
    var header=data.header
    /*var check_settlement_address_result=common.check_settlement_address($,header.settlement_address)
    if (!'ok'.equals(check_settlement_address_result)){
        throw check_settlement_address_result
    }*/

    //汇总总片数、总功率
    var total_qty = 0;
    var total_power = 0;
    var free_qty = 0;
    var _row_nums = null;
    var bu_map = common.hashMap(); //账套BU对账map
    //lot是否后置更新为是标志
    var is_lot_post_flag=false
    // 23-02-08 lwl 增加基础订单行号不重复校验
    // 1、声明校验map，key值为行号，value为1
    // 2、遍历基础订单明细，检查map里是否有key值为当前行号，无则put，有则报错
    //如果发货通知单号没填则默认生成
    if (scpStrIsNullOrEmpty(header.shipping_advice_xid)) {
        header.shipping_advice_xid=$.businessNumberService.generateByCode("shipping_advice_xid");
    }
    var check_line_no_map = common.hashMap()
    for (var i = 0; i < lines.length; i++) {
        var line=lines[i]
        // logmsg("===========line.ctr=======" + line.ctr);
        // logmsg("===========lines[0].ctr=======" + lines[0].ctr);
        // logmsg("===========line.ctr != lines[0].ctr=======" + (line.ctr != lines[0].ctr));
        // if (line.ctr != lines[0].ctr) {
        //   var throw_map = common.hashMap();
        //   if (_isNullOrEmpty(line._row_num)) {
        //       throw_map.put("_row_num",null);
        //   }else {
        //       throw_map.put("_row_num",line._row_num + 1);
        //   }
        //   throwMapLine(throw_map,"明细行CTR不一致");
        // }
        //发货通知行号也使用默认生成
        line.shipping_advice_line_xid=header.shipping_advice_xid + '-' + common.PrefixInteger((i+1),5);
        if (check_line_no_map[line.shipping_advice_line_xid] == 1){
            var throw_map = common.hashMap();
            if (_isNullOrEmpty(line._row_num)) {
                throw_map.put("_row_num",null);
            }else {
                throw_map.put("_row_num",line._row_num + 1);
            }
            throwMapLine(throw_map,"行号重复")
        }else {
            check_line_no_map.put(line.shipping_advice_line_xid,1);
        }
        // 2023-01-17 gaoyang 导入前记录明细行数
        if (!_isNullOrEmpty(line._row_num)) {
          if (_row_nums == null) {
            _row_nums = (line._row_num + 1);
          }else {
            _row_nums = _row_nums + '/' + (line._row_num + 1);
          }
        }
        // 明细字段转为大写
        shippingAdviceLineUpper(line);
        // 明细必填校验
        shippingAdviceLineCheckRequired($,header,line);

        line.unreleased_qty=line.qty
        line.released_qty=0
        line.shipping_advice_line_gid='TRINA.'+line.shipping_advice_line_xid

        //累加片数和功率
        total_qty = total_qty + line.qty;
        total_power = total_power + line.qty*(scpStrIsNullOrEmpty(line.power) ? 0 : line.power);
        free_qty = free_qty + (scpStrIsNullOrEmpty(line.free_qty)? 0 : line.free_qty);
        //如果存在明细的lot号为空，则lot是否后置更新为是
        if (common.isNullOrEmpty(line.lot_no)){
            is_lot_post_flag=true
        }

        // 2023-03-07 gaoyang 增加发货通知明细通过账套匹配BU
        var sdlAcsetToBuMap = sdlAcsetToBu($,line.ac_set,bu_map);
        bu_map = sdlAcsetToBuMap.bu_map;
        line.bu = sdlAcsetToBuMap.bu;
    }
    //如果存在明细的lot号为空，则lot是否后置更新为是
    if (is_lot_post_flag){
        header.is_lot_post='1'
    }
    // 汇总总功率和总片数
    header.qty = total_qty;
    header.free_qty = free_qty;
    header.ctr =lines.length>0? lines[0].ctr:0;
    // if (scpStrIsNullOrEmpty(header.power)) {
    //   header.power = total_power;
    //   header.total_mw = total_power/1000000;
    // }else {
    //   header.total_mw = 0;
    // }
    if (!scpStrIsNullOrEmpty(total_power)) {
      header.power = total_power;
      header.total_mw = total_power/1000000;
    }else {
      header.power = 0;
      header.total_mw = 0;
    }

    // 头字段转为大写
    shippingAdviceUpper(header)
    // 校验字段
    checkShippingAdviceField($,header,lines,_row_nums);

    header.shipping_advice_gid='TRINA.'+header.shipping_advice_line_xid
}

//发货通知更新之前
eventHandlers.update_shipping_advice_before = function ($, event) {
    var data = event.data.data;
    var logger=common.getLogger("********update_shipping_advice_before********")
    var lines=data.line.rows
    var header=data.header
    var _row_nums = null;
    logmsg("=========lines=======" + lines);
    //汇总总片数、总功率
    var total_qty = 0;
    var total_power = 0;
    var free_qty = 0;
    var bu_map = common.hashMap(); //账套BU对账map
    //判断明细的lot是否全部不为空
    var count=0;
    // 23-02-08 lwl 增加基础订单行号不重复校验
    // 1、声明校验map，key值为行号，value为1
    // 2、遍历基础订单明细，检查map里是否有key值为当前行号，无则put，有则报错
    var check_line_no_map = common.hashMap()
    for (var i = 0; i < lines.length; i++) {
        var line=lines[i]
        // logmsg("=========line1=======" + line);
        // if (line.ctr != lines[0].ctr) {
        //   var throw_map = common.hashMap();
        //   if (_isNullOrEmpty(line._row_num)) {
        //       throw_map.put("_row_num",null);
        //   }else {
        //       throw_map.put("_row_num",line._row_num + 1);
        //   }
        //   throwMapLine(throw_map,"明细行CTR不一致");
        // }
        //发货通知行号也使用默认生成
        line.shipping_advice_line_xid=header.shipping_advice_xid + '-' + common.PrefixInteger((i+1),5);
        if (check_line_no_map[line.shipping_advice_line_xid] == 1){
            var throw_map = common.hashMap();
            if (_isNullOrEmpty(line._row_num)) {
                throw_map.put("_row_num",null);
            }else {
                throw_map.put("_row_num",line._row_num + 1);
            }
            throwMapLine(throw_map,"行号重复")
        }else {
            check_line_no_map.put(line.shipping_advice_line_xid,1);
        }
        // 明细必填校验
        shippingAdviceLineCheckRequired($,header,line);
        // 明细字段转为大写
        shippingAdviceLineUpper(line);
        if (!common.isNullOrEmpty(line.lot_no)){
            count++
        }
        //累加片数和功率
        total_qty = total_qty + line.qty;
        total_power = total_power + line.qty*(scpStrIsNullOrEmpty(line.power) ? 0 : line.power);
        free_qty = free_qty + (scpStrIsNullOrEmpty(line.free_qty)? 0 : line.free_qty);

        // 2023-03-07 gaoyang 增加发货通知明细通过账套匹配BU
        var sdlAcsetToBuMap = sdlAcsetToBu($,line.ac_set,bu_map);
        bu_map = sdlAcsetToBuMap.bu_map;
        line.bu = sdlAcsetToBuMap.bu;
    }
    //如果明细的lot号全部不为空且lot是否后置为是
    // if (count==lines.length && header.is_lot_post=='1'){
    if (header.is_lot_post=='1'){
        //1.更新lot是否后置字段为已补全
        if (count==lines.length) {
          header.is_lot_post='2'
        }
        //2.查询是否已生成基础订单、运输订单并自动补全lot号(运单的明细暂时没有做，先做补全基础订单和运输订单明细)；
        var order_base_update_list=common.arrayList()  //更新基础订单列表
        var order_release_update_list=common.arrayList()  //更新运输订单列表
        var shipment_update_list=common.arrayList()  //更新运输计划列表
        // 2023-03-08 gaoyang 调整更新基础订单明细、运输订单明细、运单明细shipment_line的lot_no数据
        lines.forEach(function (line) {
          if (!_isNullOrEmpty(line.lot_no)) {
            //如果发货通知明细的柜号不为空，则更新
            var obl_list=$.queryService.select("order_base_line").eq("shipping_advice_line_gid",line.shipping_advice_line_gid).findAll()
            if (obl_list.length>0){
              //基础订单明细有数据，则循环更新
              var obl_gid_list = common.arrayList();
              for (var k = 0; k < obl_list.length; k++) {
                obl_list[k].lot_no = line.lot_no;
                obl_gid_list.add(obl_list[k].order_base_line_gid);
              }
              order_base_update_list.addAll(obl_list)

              var orl_list = $.queryService.select("order_release_line").in("obl_gid",obl_gid_list).findAll()
              var shipl_list =  $.queryService.select("shipment_line").in("order_base_line_gid",obl_gid_list).findAll()

              if (orl_list.length > 0) {
                //运输订单明细有数据，则循环更新
                for (var k = 0; k < orl_list.length; k++) {
                  orl_list[k].attribute3 = line.lot_no;
                }
                order_release_update_list.addAll(orl_list)
              }

              if (shipl_list.length > 0) {
                //运单有数据，则循环更新
                for (var k = 0; k < shipl_list.length; k++) {
                  shipl_list[k].lot_no = line.lot_no;
                }
                shipment_update_list.addAll(shipl_list)
              }
            }
          }
        })
        //更新基础订单明细的lot号
        if (order_base_update_list.length>0){
            $.queryService.batchUpdate("order_base_line", order_base_update_list, 'lot_no')
        }
        //更新运输订单明细的lot号
        if (order_release_update_list.length>0){
            $.queryService.batchUpdate("order_release_line", order_release_update_list, 'attribute3')
        }
        //更新运单明细的lot号
        if (shipment_update_list.length>0){
            $.queryService.batchUpdate("shipment_line", shipment_update_list, 'lot_no')
            for (var k = 0; k < shipment_update_list.length; k++) {
              shipment_update_list[k].shipment_xid = shipment_update_list[k].shipment_gid.replace("TRINA.","");
            }
            logmsg("==========shipment_update_list=========" + shipment_update_list);
            // 2023-03-08 重新触发WMS装车计划同步接口
            // var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
            // adapterProtocolService.outputs(null,"build_Loading_plan",shipment_update_list);
        }
    }
    // 头字段转为大写
    // 汇总总功率和总片数
    header.qty = total_qty;
    header.free_qty = free_qty;
    header.ctr = lines[0].ctr;
    if (scpStrIsNullOrEmpty(header.power)) {
        header.power = total_power;
        header.total_mw = total_power/1000000;
    }else {
        header.total_mw = 0;
    }
    shippingAdviceUpper(header)
    // 校验字段
    checkShippingAdviceField($,header,lines,_row_nums);
}

// 发货通知头字段转为大写
function shippingAdviceUpper(header) {
  header.module_type=header.module_type==null?null:header.module_type.toUpperCase();  //货物类型-产品
  header.channel=header.channel==null?null:header.channel.toUpperCase();  //销售类型
  header.inco_term_gid=header.inco_term_gid==null?null:header.inco_term_gid.toUpperCase();  //贸易条款
  header.sales_area=header.sales_area==null?null:header.sales_area.toUpperCase();  //销售区域
  header.max_model=header.max_model==null?null:header.max_model.toUpperCase();  //最大车型
}
// 发货通知明细字段转为大写
function shippingAdviceLineUpper(line) {
  line.destination_port=line.destination_port==null?null:line.destination_port.toString().toUpperCase(); //目的港
  line.inco_term_gid=line.inco_term_gid==null?null:line.inco_term_gid.toString().toUpperCase();  //贸易条款
  line.type=line.type==null?null:line.type.toString().toUpperCase(); //产品
  line.max_model=line.max_model==null?null:line.max_model.toString().toUpperCase();  //最大车型
  line.ac_set=line.ac_set==null?null:line.ac_set.toString().toUpperCase();  //账套
}
// 发货通知字段校验正确性
function checkShippingAdviceField($,header,lines,_row_nums) {
  var throw_map = common.hashMap();
  throw_map.put("_row_num",_row_nums);
  // 订单类型
  var check_list = $.queryService.select("choice").eq("category","order_release_type").eq("label",header.order_type).findAll()
  if (check_list.length<=0){
    var msg = "订单类型填写错误！";
    throwMapLine(throw_map,msg);
  }
  // 销售类型
  var check_list = $.queryService.select("basemodel").eq("query_type","SALE_TYPE_TO_SL_TYPE").eq("sou1",header.channel).findAll()
  if (check_list.length<=0){
    var msg = "销售类型填写错误！";
    throwMapLine(throw_map,msg);
  }
  //客户名称
  /*check_list=$.queryService.select("customerQuery").eq("location_xid",header.customer).findAll()
  if (check_list.length<=0){
        var msg = "客户名称填写错误！";
        throwMapLine(throw_map,msg);
  }else{
      header.customer_gid=check_list[0].location_gid
  }*/
  //运输方式
  if(!common.isNullOrEmpty(header.transport_mode)){
      //用label或者value进行校验
      check_list=$.queryService.select("choice").eq("category","transport_mode").eq("label",header.transport_mode).findAll()
      var value_check_list=$.queryService.select("choice").eq("category","transport_mode").eq("value",header.transport_mode).findAll()
      if (check_list.length<=0&&value_check_list.length<=0){
          var msg = "运输方式填写错误！";
          throwMapLine(throw_map,msg);
      }else{
          header.transport_mode=check_list.length<=0?value_check_list[0].value:check_list[0].value
      }
  }
  if(common.isNullOrEmpty(header.sales_area)){
      var msg = '销售区域不能为空;'
      throwMapLine(throw_map,msg);
  }else{
      var list=$.queryService.select("saleZoneQuery").eq("des",header.sales_area).findAll();
      if (list.length<=0){
          var msg = '销售区域填写不正确;'
          throwMapLine(throw_map,msg);
      }
  }
  if(scpStrIsNullOrEmpty(header.log_work_group)){
        throw '物流工作组为空;'
    }else{
        check_list = $.queryService.select("basequery").eq("query_type","WORK_GROUP").findAll("des");
        var check= true;
        for (var j = 0; j < check_list.length; j++) {
            if (check_list[j].des == header.log_work_group) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '物流工作组填写不正确;'
        }
  }
}

//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
  if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
    return true;
  }else {
    return false;
  }
}

// 检查发货通知明细必填
function shippingAdviceLineCheckRequired($,header,line) {
  var check_list;
  var throw_map = common.hashMap();
  logmsg("=========line=======" + line);
  if (_isNullOrEmpty(line._row_num)) {
    throw_map.put("_row_num",null);
  }else {
    throw_map.put("_row_num",line._row_num + 1);
  }
  if (scpStrIsNullOrEmpty(line.qty)) {
    var msg = '发货通知明细Qty不能为空或为0';
    throwMapLine(throw_map,msg)
  }
  /*if (scpStrIsNullOrEmpty(line.power)) {
      var msg = '发货通知明细功率不能为空或为0'
      throwMapLine(throw_map,msg)
  }*/
  if (scpStrIsNullOrEmpty(line.shipping_advice_line_xid)) {
      var msg = '发货通知行号不能为空'
      throwMapLine(throw_map,msg)
  }
  if (scpStrIsNullOrEmpty(line.inco_term_gid)) {
      var msg = '发货通知明细贸易条款不能为空'
      throwMapLine(throw_map,msg)
  }
  if (scpStrIsNullOrEmpty(line.customer_inco_term_gid)) {
      var msg = '发货通知明细客户贸易条款不能为空'
      throwMapLine(throw_map,msg)
  }
  if (scpStrIsNullOrEmpty(line.reservoir_area)) {
      var msg = '发货通知明细库区不能为空'
      throwMapLine(throw_map,msg)
  }
  if (scpStrIsNullOrEmpty(line.ac_set)) {
      var msg = '发货通知明细账套不能为空'
      throwMapLine(throw_map,msg)
  }
  /*if (scpStrIsNullOrEmpty(line.gpi_no)) {
      var msg = '发货通知明细GPI.NO.不能为空'
      throwMapLine(throw_map,msg)
  }*/
  if (scpStrIsNullOrEmpty(line.type)) {
        var msg = '发货通知明细产品不能为空'
        throwMapLine(throw_map,msg)
  }
  check_list=$.queryService.select("item_query").eq("packaged_item_xid",line.type).findAll("item__attribute1")
  if (check_list.length<=0){
        var msg = "产品填写错误！"
        throwMapLine(throw_map,msg);
    }else{
        //产品货物类型为组件时功率必填
        if (check_list[0].item__attribute1=='组件'&&scpStrIsNullOrEmpty(line.power)){
            var msg = "产品货物类型为组件时功率不能为空或为0!"
            throwMapLine(throw_map,msg);
        }
        if(check_list[0].item__attribute1=='靠架'){
            //如果为靠架产品,那么明细的gpi为头的gpi
            line.customer_pi_number=header.pi_number
        }
  }
  if (scpStrIsNullOrEmpty(line.customer_pi_number)) {
      var msg = '发货通知明细GPI不能为空'
      throwMapLine(throw_map,msg)
  }else{
      line.gpi_no=line.customer_pi_number
      line.customer_pi_number=null
  }


  if (header.order_type.indexOf("海外") >= 0) {
      if (scpStrIsNullOrEmpty(line.destination_port)) {
          var msg = '发货通知明细目的港不能为空'
          throwMapLine(throw_map,msg)
      }
      var destination_port_check = $.queryService.select("portQuery").eq("location_xid",line.destination_port).findAll();
      if(destination_port_check.size() <= 0){
          var msg = '发货通知明细目的港填写有误'
          throwMapLine(throw_map,msg)
      }else {
          line.destination_port_gid = destination_port_check[0].location_gid;
      }
  }else if (header.order_type.indexOf("国内") >= 0) {

  }
  if(!scpStrIsNullOrEmpty(line.destination_port)){
      check_list=$.queryService.select("portQuery").eq("location_xid",line.destination_port).findAll()
      if (check_list.length<=0){
          var msg = "目的港填写错误！"
          throwMapLine(throw_map,msg);
      }else{
          line.destination_port_gid=check_list[0].location_gid
      }
  }

  check_list=$.queryService.select("inco_term").eq("inco_term_gid",line.inco_term_gid).findAll()
  if (check_list.length<=0){
      var msg = "贸易条款填写错误！"
      throwMapLine(throw_map,msg);
  }
  if(!common.isNullOrEmpty(line.ori_receiving_warehouse)){
      check_list=$.queryService.select("whFactoryQuery").eq("location_xid",line.ori_receiving_warehouse).findAll()
      if (check_list.length<=0){
          var msg = "原始收货仓库填写错误！"
          throwMapLine(throw_map,msg);
      }
  }
  if(!common.isNullOrEmpty(line.max_model)){
      check_list=$.queryService.select("equipment_group").eq("equipment_group_xid",line.max_model).findAll()
      if (check_list.length<=0){
          var msg = "最大车型填写错误！"
          throwMapLine(throw_map,msg);
      }
  }
  check_list=$.queryService.select("erp_id").eq("code",line.ac_set).findAll()
  if (check_list.length<=0){
      var msg = "账套填写错误！"
      throwMapLine(throw_map,msg);
  }
  if (!common.isNullOrEmpty(line.fob)){
      check_list= $.queryService.select("fobServprovQuery").eq("loc__location_xid",line.fob).findAll()
      if (check_list.length<=0){
          var msg = "FOB填写错误！"
          throwMapLine(throw_map,msg);
      }
  }
  check_list=$.queryService.select("inco_term").eq("inco_term_gid",line.customer_inco_term_gid).findAll()
  if (check_list.length<=0){
      var msg = "客户贸易条款填写错误！"
      throwMapLine(throw_map,msg);
  }
  if (!common.isNullOrEmpty(line.reservoir_area)){
  check_list=$.queryService.select("whFactoryQuery").eq("location_xid",line.reservoir_area).findAll("location_gid")
      if (check_list.length<=0){
          var msg = "库区填写错误！"
          throwMapLine(throw_map,msg);
      }else{
          line.reservoir_area_gid=check_list[0].location_gid
      }
  }
  //判断发货通知收货详细地址长度
  if(!common.isNullOrEmpty(line.destination) && line.destination.length()>130){
      var msg = "收货详细地址长度最多130个字"
      throwMapLine(throw_map,msg);
  }
  //1.根据导入方式判断是否为国内外,国内添加签收人/联系方式/收货省份/收货城市/收货联系地址的校验
  //2.给目的地赋值
  var dest_location_gid=""
  if(header.data_source=='input' || header.data_source=='manual'){
        if (header.order_type.indexOf('国内') >= 0){
            //说明为国内，校验联系人、电话、收货详细地址、省份、城市必填
            if (common.isNullOrEmpty(line.sign) || common.isNullOrEmpty(line.tel) || common.isNullOrEmpty(line.receiving_province)
                || common.isNullOrEmpty(line.receiving_city) || common.isNullOrEmpty(line.destination)){
                var msg = "国内订单:签收人/联系方式/收货省份/收货城市/收货联系地址都不能为空！"
                throwMapLine(throw_map,msg);
            }
            if (header.order_type=='国内组件'&&common.isNullOrEmpty(line.current_grading)){
                var msg = "国内组件电流分档不能为空"
                throwMapLine(throw_map,msg);
            }
            dest_location_gid= common.get_dest_location_gid($,line.sign,line.tel,line.destination,header.customer,line.receiving_province,line.receiving_city)
        }else{
            //if (line.inco_term_gid=="DDP" || line.inco_term_gid=="DAP" || line.inco_term_gid=="FOB")
            if (line.inco_term_gid=="DDP" || line.inco_term_gid=="DAP"){
                dest_location_gid= common.get_dest_location_gid($,line.sign,line.tel,line.destination,header.customer,line.receiving_province,line.receiving_city)
            }else{
                //贸易条款不在上面三种的，直接取目的港的值
                dest_location_gid=line.destination_port_gid
            }
        }
  }else{
      //接口导入,使用region判断是否为国内
      if (header.region=='CHN'){
          if (common.isNullOrEmpty(line.sign) || common.isNullOrEmpty(line.tel) || common.isNullOrEmpty(line.receiving_province)
              || common.isNullOrEmpty(line.receiving_city) || common.isNullOrEmpty(line.destination)){
              var msg = "国内订单:签收人/联系方式/收货省份/收货城市/收货联系地址都不能为空！"
              throwMapLine(throw_map,msg);
          }
          dest_location_gid= common.get_dest_location_gid($,line.sign,line.tel,line.destination,header.customer,line.receiving_province,line.receiving_city)
      }else{
          //if (line.inco_term_gid=="DDP" || line.inco_term_gid=="DAP" || line.inco_term_gid=="FOB")
          if (line.inco_term_gid=="DDP" || line.inco_term_gid=="DAP"){
              dest_location_gid= common.get_dest_location_gid($,line.sign,line.tel,line.destination,header.customer,line.receiving_province,line.receiving_city)
          }else{
              //贸易条款不在上面三种的，直接取目的港的值
              dest_location_gid=line.destination_port_gid
          }
      }
  }
  line.dest_location_gid=dest_location_gid
  //判断托盘数、每托片数和单拖剩余片数
  /*if (scpStrIsNullOrEmpty(line.qty_per_pallet)) {
        var msg = '发货通知每托片数不能为空'
        throwMapLine(throw_map,msg)
  }
  if (scpStrIsNullOrEmpty(line.pallets)) {
        var msg = '发货通知推盘数不能为空'
        throwMapLine(throw_map,msg)
  }
  if ((line.qty_per_pallet * line.pallets)<line.qty){
      //如果托盘数*每托片数 < qty 则报错
      var msg = "托盘数和每托片数之积不能小于Qty！"
      throwMapLine(throw_map,msg);
  }else{
      line.single_left_piece=(line.qty_per_pallet * line.pallets)-line.qty
      if (line.single_left_piece<0){
          var msg = "单托剩余片数必须大于0"
          throwMapLine(throw_map,msg);
      }else if(line.single_left_piece>=line.qty_per_pallet){
          var msg = "单托剩余片数必须小于每托片数"
          throwMapLine(throw_map,msg);
      }
  }*/
  //如果每托片数和托数不为空且大于0，则未发放托数(unreleased_pallets)默认值=托数，已发放托数(released_pallets)默认值=0；否则两个字段默认值都=0
  if (!scpStrIsNullOrEmpty(line.pallets)&&!scpStrIsNullOrEmpty(line.qty_per_pallet)&&line.pallets>0&&line.qty_per_pallet>0){
      line.unreleased_pallets=line.pallets
      line.released_pallets=0
  }else{
      line.unreleased_pallets=0
      line.released_pallets=0
  }

}

//导入发货计划之前
eventHandlers.insert_delivery_plan_before = function ($, event) {
    var data = event.data.data;
    var logger=common.getLogger("********insert_delivery_plan_before********")
    var header=data.header
    //部分字段转成大写
    delivery_plan_toUpperCase(header)
    if (common.isNullOrEmpty(header.delivery_plan_xid)){
        header.delivery_plan_xid=$.businessNumberService.generateByCode("delivery_plan_xid");
    }
    if (common.isNullOrEmpty(header.origin_name)){
        throw '排产地不能为空;'
    }
    /*if (common.isNullOrEmpty(header.source_location_gid)){
        throw '货源地不能为空;'
    }else{
        var list=$.queryService.select("production_base").eq("product_base",header.source_location_gid).findAll();
        if (list.length<=0){
            throw '货源地填写不正确;'
        }
    }*/
    if (common.isNullOrEmpty(header.pi_number)){
        throw 'PI号不能为空;'
    }
    /*if (common.isNullOrEmpty(header.customer_name)){
        throw '客户名称不能为空;'
    }else{
        var list=$.queryService.select("customerQuery").eq("location_xid",header.customer_name).findAll();
        if (list.length<=0){
            throw '客户名称填写不正确;'
        }
    }*/
    if (!common.isNullOrEmpty(header.destination_port)){
        var list=$.queryService.select("portQuery").eq("location_xid",header.destination_port).findAll();
        if (list.length<=0){
            throw '目的港填写不正确;'
        }
    }
    if (common.isNullOrEmpty(header.sales_area)){
        throw '销售区域不能为空;'
    }else{
        var list=$.queryService.select("saleZoneQuery").eq("des",header.sales_area).findAll();
        if (list.length<=0){
            throw '销售区域填写不正确;'
        }else{
            if (header.sales_area=='CHINA'&&common.isNullOrEmpty(header.packing_specification)){
                throw  '销售区域为国内包装规格必填;'
            }
            if (header.sales_area!='CHINA'&&common.isNullOrEmpty(header.customer_inco_term_gid)){
                throw  '销售区域为国际客户贸易条款必填;'
            }
            if (header.sales_area=='CHINA'&&common.isNullOrEmpty(header.customer_inco_term_gid)){
                header.customer_inco_term_gid='DDP'
            }
        }
    }
    if (common.isNullOrEmpty(header.sale_channel)){
        throw '销售渠道不能为空;'
    }else{
        var list=$.queryService.select("choice").eq("category","channel").eq("label",header.sale_channel).findAll()
        if (list.length<=0){
            throw '销售渠道填写不正确;'
        }else{
            header.sale_channel=list[0].value
        }
    }
    if (common.isNullOrEmpty(header.source_type)){
        throw '来源类型不能为空;'
    }else{
        var list=$.queryService.select("choice").eq("category","source_type").eq("label",header.source_type).findAll()
        var list2=$.queryService.select("choice").eq("category","source_type").eq("value",header.source_type).findAll()
        if (list.length<=0 && list2.length<=0){
            throw '来源类型填写不正确;'
        }else{
            header.source_type=list.length>0?list[0].value:list2[0].value
        }
    }
    if (common.isNullOrEmpty(header.is_odm)){
        throw '是否ODM不能为空;'
    }else{
        var list=$.queryService.select("choice").eq("category","是否").eq("label",header.is_odm).findAll()
        var list2=$.queryService.select("choice").eq("category","是否").eq("value",header.is_odm).findAll()
        if (list.length<=0 && list2.length<=0){
            throw '是否ODM填写不正确;'
        }else{
            header.is_odm=list.length>0?list[0].value:list2[0].value
        }
    }
    if (common.isNullOrEmpty(header.transport_type)){
        throw '运输方式不能为空;'
    }else{
        var list=$.queryService.select("choice").eq("category","transport_mode").eq("label",header.transport_type).findAll()
        var list2=$.queryService.select("choice").eq("category","transport_mode").eq("value",header.transport_type).findAll()
        if (list.length<=0 && list2.length<=0){
            throw '运输方式填写不正确;'
        }else if(header.transport_type=='空运' || header.transport_type=='3'){
            throw '运输方式不能为空运;'
        }else{
            if (common.isNullOrEmpty(header.destination_port)&&header.transport_type=='海运'){
               throw '运输方式为海运时目的港不能为空;'
            }
            header.transport_type=list.length>0?list[0].value:list2[0].value
        }

    }
    if (common.isNullOrEmpty(header.product_family)){
        throw '产品族不能为空;'
    }else{
        var list=$.queryService.select("item_query").eq("packaged_item_xid",header.product_family).findAll();
        if (list.length<=0){
            throw '产品族填写不正确;'
        }
    }
    if (common.isNullOrEmpty(header.product_range)){
        throw '产品系列不能为空;'
    }
    if (common.isNullOrEmpty(header.plan_shipment_quantity)){
        throw '计划发货数量不能为空;'
    }
    if (!common.isNullOrEmpty(header.power) && common.isNullOrEmpty(header.total_mw)){
        header.total_mw=(header.plan_shipment_quantity * header.power)/1000000
    }
    /*if(!common.isNullOrEmpty(header.fob)){
        var list=$.queryService.select("fobServprovQuery").eq("loc__location_xid",header.fob).findAll();
        if (list.length<=0){
            throw 'FOB货代填写不正确;'
        }
    }*/
    if(!common.isNullOrEmpty(header.inco_term_gid)){
        var list=$.queryService.select("inco_term").eq("inco_term_gid",header.inco_term_gid).findAll();
        if (list.length<=0){
            throw '贸易条款填写不正确;'
        }
    }
    if(!common.isNullOrEmpty(header.customer_inco_term_gid)){
        var list=$.queryService.select("inco_term").eq("inco_term_gid",header.customer_inco_term_gid).findAll();
        if (list.length<=0){
            throw '客户贸易条款填写不正确;'
        }
    }
    if (common.isNullOrEmpty(header.plan_release_date)){
        throw '计划放货日期不能为空;'
    }
    if (common.isNullOrEmpty(header.count_sales_month)){
        throw '统计销售月份不能为空;'
    }
}

function throwMapLine(throw_map,msg) {
  throw_map.put("msg",msg);
  if (!_isNullOrEmpty(throw_map._row_num)) {
    throw throw_map;
  }else {
    throw msg
  }
}
//发货计划字段转成大写
function delivery_plan_toUpperCase(header) {
    header.sale_channel=header.sale_channel==null?null:header.sale_channel.toString().toUpperCase(); //销售区域
    header.dest_location_gid=header.dest_location_gid==null?null:header.dest_location_gid.toString().toUpperCase(); //目的地
    header.destination_port=header.destination_port==null?null:header.destination_port.toString().toUpperCase(); //目的港
}

//根据账套查询bu
function sdlAcsetToBu($,ac_set,bu_map) {
  var map = common.hashMap();
  var bu = '';

  if (!bu_map[ac_set]) {
    var list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",ac_set).findAll();
    if (list.size() > 0) {
      bu = list[0].sou1;
      bu_map.put(ac_set,list[0].sou1);
    }else {
      bu_map.put(ac_set,bu);
    }
  }else {
    bu = bu_map[ac_set];
  }

  map.put("bu",bu);
  map.put("bu_map",bu_map);
  return map;
}


//发货计划更新之前
eventHandlers.delivery_plan_update_before = function ($, event) {
    //要更新的对象
    var data = event.data.data;
    logmsg("=========要更新的对象为"+common.toJson(data))
    //库里的对象
    var orig=$.queryService.select("delivery_plan").eq("delivery_plan_gid",data.delivery_plan_gid).find()
    logmsg("=========库里的对象为"+common.toJson(orig))
    //记录更新的描述
    var message=""
    var attribute_name=common.hashMap(
        "pi_number","PI号",
        "customer_name","客户名称",
        "sales_area","销售区域",
        "sale_channel","销售渠道",
        "origin_name","排产地",
        "source_location_gid","货源地",
        "transport_type","运输方式",
        "fob","FOB货代",
        "destination_port","目的港",
        "dest_location_gid","目的地",
        "customer_inco_term_gid","客户贸易条款",
        "is_odm","是否ODM",
        "product_family","产品族",
        "product_range","产品系列",
        "total_mw","总功率",
        "plan_shipment_quantity","计划发运数量",
        "power","功率",
        "packing_specification","包装规格",
        "count_sales_month","统计销售月份",
        "delivery_place","合同要求交货地点",
        "log_work_group","物流工作组",
        "plan_release_date","计划放货日期"
    )
    attribute_name.forEach(function (attribute,value) {
        if (attribute=='plan_release_date'){
            if (typeof data.plan_release_date=='string'){
                if((common.formatDateTime(orig.plan_release_date, 'yyyy-MM-dd').toString() != data.plan_release_date )){
                    message+="更新前的"+value+"为:"+common.formatDateTime(orig.plan_release_date, 'yyyy-MM-dd')+",更新后为:"+data.plan_release_date+";"
                }
            }else {
                if((common.formatDateTime(orig.plan_release_date, 'yyyy-MM-dd HH:mm:ss').toString() != common.formatDateTime(data.plan_release_date, 'yyyy-MM-dd HH:mm:ss').toString() )){
                    message+="更新前的"+value+"为:"+common.formatDateTime(orig.plan_release_date, 'yyyy-MM-dd HH:mm:ss')+",更新后为:"+common.formatDateTime(data.plan_release_date, 'yyyy-MM-dd HH:mm:ss')+";"
                }
            }
        }else{
            if (data[attribute] != orig[attribute]){
                message+="更新前的"+value+"为:"+orig[attribute]+",更新后为:"+data[attribute]+";"
            }
        }
    })
    //记录更新日志
    if (!common.isNullOrEmpty(message)){
        var insert_map=common.hashMap(
            "delivery_plan_gid",data.delivery_plan_gid,
            "delivery_plan_xid",data.delivery_plan_gid.substring(6),
            "change_detail",message
        )
        $.queryService.insert("change_history_for_dp", insert_map);
        //data.change_detail=message
    }

}
