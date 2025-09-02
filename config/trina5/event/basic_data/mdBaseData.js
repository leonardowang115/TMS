function logmsg(msg){
  common.getLogger("********mdBaseData.js********").info(msg)
}

eventHandlers.mdbasedataQueryInsertBefore = function ($, event) {
  var data = event.data.data;
  var header = data.header;
  logmsg("=====mdbasedataQueryInsertBefore===data==========" + data);
  //1、数据变量声明
  var query_type = header.query_type;
  var sou1 = header.sou1;
  var sou2 = header.sou2;
  var sou3 = header.sou3;
  var des = header.des;
  var execute_bu = header.execute_bu;
  var select = $.queryService.select("md_base_data");
  if (common.isNullOrEmpty(query_type)){
    throw '参数类型字段不能为空'
  }else {
    select.eq("query_type",query_type)
  }
  if (common.isNullOrEmpty(sou1)){
    select.isNull("sou1")
  }else {
    select.eq("sou1",sou1)
  }
  if (common.isNullOrEmpty(sou2)){
    select.isNull("sou2")
  }else {
    select.eq("sou2",sou2)
  }
  if (common.isNullOrEmpty(sou3)){
    select.isNull("sou3")
  }else {
    select.eq("sou3",sou3)
  }
  if (common.isNullOrEmpty(des)){
    throw '目标字段不能为空'
  }else {
    select.eq("des",des)
  }
  if (common.isNullOrEmpty(execute_bu)){
    throw '事业部字段不能为空'
  }else {
    select.eq("execute_bu",execute_bu)
  }
  var list_check =select.findAll();

  logmsg("========list_check==========" + list_check);
  if (list_check.size() > 0) {
    throw '系统中已存在数据：对应类型=['+ query_type +'],源字段A=['+ sou1 +'],源字段B=['+ sou2 +'],源字段C=['+ sou3 +'],目标字段=['+ des +'],所属事业部=['+ execute_bu +']'
  }

  if(execute_bu == 'CMBU'){
    // 2022-06-09 gaoyang 新增海南月度额度校验，不能有重复
    if (query_type == 'HAINAN_INVOICING_QUOTA') {
      if (common.isNullOrEmptyNew(sou1)) {
        throw '海南月度额度信息需要维护海南天合结算账套'
      }
      var hainan_check = $.queryService.select("md_base_data").eq("query_type",query_type).eq("sou1",sou1).eq("execute_bu","CMBU").findAll();
      if (hainan_check.size() > 0) {
        throw '不能重复新增海南月度额度信息'
      }else {
        //校验额度是否为正数
        if (!/^[+]{0,1}[1-9]\d*$|^[+]{0,1}(0\.\d*[1-9])$|^[+]{0,1}([1-9]\d*\.\d*[1-9])$/.test(des)) {
          throw '海南月度额度必须为正数'
        }else {
            // 插入或更新-月度额度记录表[TRI_HAINAN_INVOICING_QUOTA]
            // 暂不处理
        }
      }
    }else if (query_type == 'HAINAN_AC_SET') {
      // 2023-05-16 gaoyang 新增海南天合结算账套校验
      // 校验sou1(优先级)不能为空且为正整数
      if (common.isNullOrEmptyNew(sou1)) {
        throw '新增海南天合结算账套的优先级不能为空'
      }else if (!/^[+]{0,1}(\d+)$/.test(sou1)) {
        throw '新增海南天合结算账套的优先级必须为正整数'
      }
      if (common.isNullOrEmptyNew(sou2)) {
        throw '新增海南天合结算账套的ERPID不能为空'
      }
      if (common.isNullOrEmptyNew(sou3)) {
        throw '新增海南天合结算账套的预算号不能为空'
      }
      // 校验目标字段(账套)是否重复
      var hainan_check = $.queryService.select("md_base_data").eq("query_type",query_type).eq("des",des).eq("execute_bu","CMBU").findAll();
      if (hainan_check.length > 0) {
        throw '不能重复新增海南天合结算账套'
      }
      var hainan_check = $.queryService.select("md_base_data").eq("query_type",query_type).eq("sou1",sou1).eq("execute_bu","CMBU").findAll();
      if (hainan_check.length > 0) {
        throw '海南天合结算账套优先级不能重复'
      }
    }
  }
}

eventHandlers.mdBaseCostTypeCategoryQueryUpdateBefore = function ($, event) {
  var data = event.data.data;
  var header = common.isNullOrEmpty(data.header) ? data : data.header;
  logmsg("=====mdBaseCostTypeCategoryQueryUpdateBefore===header==========" + (header));
  //1、数据变量声明
  var query_type = header.query_type;
  var sou1 = header.sou1;
  var sou_order_type = header.sou_order_type;
  var sou_shipment_type = header.sou_shipment_type;
  var sou_pricing_method = header.sou_pricing_method;
  var execute_bu = header.execute_bu;

  if (!common.isNullOrEmpty(sou_shipment_type)) {
    var sou_shipment_type_new = '';
    if (sou_shipment_type.toString().indexOf('陆运运输') >= 0) {
      sou_shipment_type_new = (sou_shipment_type_new=='' ? '' : (sou_shipment_type_new+', ')) + '陆运运输';
    }
    if (sou_shipment_type.toString().indexOf('拖车段') >= 0) {
      sou_shipment_type_new = (sou_shipment_type_new=='' ? '' : (sou_shipment_type_new+', ')) + '拖车段';
    }
    if (sou_shipment_type.toString().indexOf('海运段') >= 0) {
      sou_shipment_type_new = (sou_shipment_type_new=='' ? '' : (sou_shipment_type_new+', ')) + '海运段';
    }
    if (sou_shipment_type.toString().indexOf('空运段') >= 0) {
      sou_shipment_type_new = (sou_shipment_type_new=='' ? '' : (sou_shipment_type_new+', ')) + '空运段';
    }
    if (sou_shipment_type.toString().indexOf('铁运段') >= 0) {
      sou_shipment_type_new = (sou_shipment_type_new=='' ? '' : (sou_shipment_type_new+', ')) + '铁运段';
    }
    if (sou_shipment_type.toString().indexOf('国际陆运') >= 0) {
      sou_shipment_type_new = (sou_shipment_type_new=='' ? '' : (sou_shipment_type_new+', ')) + '国际陆运';
    }
    if (sou_shipment_type.toString().indexOf('海外当地') >= 0) {
      sou_shipment_type_new = (sou_shipment_type_new=='' ? '' : (sou_shipment_type_new+', ')) + '海外当地';
    }

    if (sou_shipment_type_new == '') {
       header.sou_shipment_type = null
    }else {
       header.sou_shipment_type = '['+ sou_shipment_type_new +']'
    }
  }
}
